/**
 * SortableList — songs that can be held and dragged into another order.
 *
 * The held row lifts out of the list and follows the finger on the UI thread; its
 * place stays open and the rows around it glide aside. The gesture sits on the
 * list, not on a row: a row is moved about while it is dragged, and would lose the touch.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector, PointerType } from 'react-native-gesture-handler';
import Animated, {
  LinearTransition,
  runOnJS,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ScrollEdges } from '@/components/ui/ScrollFade';
import { EASE_OUT, rubberband, springs } from '@/design/motion';
import { isDesktop } from '@/desktop/bridge';
import { useHeldPointer } from '@/hooks/useHeldPointer';
import { haptics } from '@/lib/haptics';
import type { Song } from '@/types';

/** Long enough not to catch a scroll, short enough to beat a menu's long press. */
const HOLD_MS = 260;
/** With a mouse there is nothing to tell apart from scrolling, so moving is enough. */
const MOUSE_SLOP = 6;
/** Near an edge the list scrolls by itself, faster the closer the finger gets. */
const EDGE = 90;
const MAX_SPEED = 900;
const TOWARDS = 24;
/** The desktop app's bars are around the list, not over it. */
const UNDER_BARS = isDesktop ? 0 : 1;
const LIFT = 0.035;
/** Short, as the list takes no new touch until the row is in its place. */
const LAND = { duration: 260, dampingRatio: 0.9 };

// Springs do not reach the web version, which would slide at one speed instead.
const GLIDE = isDesktop
  ? LinearTransition.duration(180).easing(EASE_OUT)
  : LinearTransition.springify().dampingRatio(1).duration(300);

/** Swallows the click a mouse makes on letting go; React Native's types do not know it. */
const onClickCapture = (handler: (event: { stopPropagation: () => void; preventDefault: () => void }) => void) =>
  (isDesktop ? { onClickCapture: handler } : null) as object | null;

export interface SortableListProps {
  songs: Song[];
  renderSong: (song: Song, index: number) => ReactElement;
  /** `to` is the song's new place in `songs`. */
  onMove: (song: Song, to: number) => void;
  header?: ReactElement | null;
  footer?: ReactElement | null;
  empty?: ReactElement | null;
  paddingTop?: number;
  /** Also how much of the bottom lies under the floating bars. */
  paddingBottom?: number;
  style?: StyleProp<ViewStyle>;
  /** The songs stay in their order. */
  fixed?: boolean;
  /** Behind the lifted row, for rows with no background of their own. */
  liftedStyle?: StyleProp<ViewStyle>;
  /** The colour behind the list, into which its edges fade. */
  fade?: string;
}

export function SortableList({ songs, renderSong, onMove, header, footer, empty, paddingTop = 0, paddingBottom = 0, style, fixed = false, liftedStyle, fade }: SortableListProps) {
  const reduced = useReducedMotion();
  const list = useAnimatedRef<Animated.FlatList<Song>>();
  const box = useRef<View>(null);
  /** The order on screen while a song is held. */
  const [drag, setDrag] = useState<{ song: Song; order: Song[] } | null>(null);
  useHeldPointer(box, drag !== null);

  const count = useSharedValue(0);
  const step = useSharedValue(0);
  const start = useSharedValue(0);
  const height = useSharedValue(0);
  const scroll = useSharedValue(0);
  const content = useSharedValue(0);
  const held = useSharedValue(false);
  /** Let go, but still on its way to its place. */
  const landing = useSharedValue(false);
  const finger = useSharedValue(0);
  const from = useSharedValue(0);
  const grab = useSharedValue(0);
  const to = useSharedValue(0);
  const top = useSharedValue(0);
  const lift = useSharedValue(0);

  // A song may have left the list while another was held, by being played.
  const shown = drag ? drag.order.filter((song) => songs.some((s) => s.id === song.id)) : songs;

  useEffect(() => count.set(shown.length), [count, shown.length]);

  // The gesture is made once: a new one in the middle of a drag would drop the song.
  // So what it calls reads the newest songs from here.
  const latest = useRef({ songs, drag, onMove });
  useEffect(() => {
    latest.current = { songs, drag, onMove };
  });

  const begin = useCallback((index: number) => {
    const { songs: order } = latest.current;
    const song = order[index];
    if (!song) return;
    haptics.longPress();
    setDrag({ song, order });
  }, []);
  const shift = useCallback((index: number) => {
    haptics.selection();
    setDrag((now) => {
      if (!now) return now;
      const order = now.order.filter((s) => s.id !== now.song.id);
      order.splice(index, 0, now.song);
      return { ...now, order };
    });
  }, []);
  const finish = useCallback((index: number) => {
    const { songs: order, drag: moved, onMove: move } = latest.current;
    // The list and the lifted row change in the same draw, so nothing flickers.
    if (moved && order[index]?.id !== moved.song.id) move(moved.song, index);
    setDrag(null);
  }, []);

  const follow = useCallback(() => {
    'worklet';
    const first = start.get() - scroll.get();
    const last = first + (count.get() - 1) * step.get();
    const wanted = finger.get() - grab.get();
    top.set(
      wanted < first ? first - rubberband(first - wanted, step.get()) : wanted > last ? last + rubberband(wanted - last, step.get()) : wanted,
    );
    const next = Math.max(0, Math.min(count.get() - 1, Math.round((top.get() - first) / step.get())));
    if (next === to.get()) return;
    to.set(next);
    runOnJS(shift)(next);
  }, [count, finger, grab, scroll, shift, start, step, to, top]);

  const edgeScroll = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (!held.get()) return;
    // Picked up near an edge, a song stays put until it is taken closer to it.
    const upper = Math.min(paddingTop + EDGE, from.get() - TOWARDS);
    const lower = Math.max(height.get() - UNDER_BARS * paddingBottom - EDGE, from.get() + TOWARDS);
    const above = upper - finger.get();
    const below = finger.get() - lower;
    // Only while there is another place to go to in that direction.
    const near = above > 0 && to.get() > 0 ? -above : below > 0 && to.get() < count.get() - 1 ? below : 0;
    if (near === 0) return;
    const speed = Math.max(-1, Math.min(1, near / EDGE)) * MAX_SPEED;
    scrollTo(list, 0, Math.max(0, scroll.get() + (speed * (timeSincePreviousFrame ?? 16)) / 1000), false);
    follow();
  }, false);

  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.set(event.contentOffset.y);
  });

  const rowAt = useCallback((y: number) => {
    'worklet';
    if (step.get() === 0) return -1;
    const index = Math.floor((y + scroll.get() - start.get()) / step.get());
    return index >= 0 && index < count.get() ? index : -1;
  }, [count, scroll, start, step]);

  const scrollByEdge = edgeScroll.setActive;
  const pan = useMemo(() => {
    const gesture = Gesture.Pan()
      .maxPointers(1)
      // Anywhere else, such as a text field above the songs, keeps its own long press.
      .onTouchesDown((event, manager) => {
        // A finger on a touch screen PC scrolls.
        if (isDesktop && event.pointerType !== PointerType.MOUSE) return manager.fail();
        if (landing.get() || count.get() < 2 || rowAt(event.allTouches[0].y) < 0) manager.fail();
      })
      .onBegin((event) => {
        from.set(event.y);
      })
      // `begin` and `finish` read the newest songs when they run, not while drawing.
      // eslint-disable-next-line react-hooks/refs
      .onStart((event) => {
        // Where it was pressed: a mouse has moved a little by now.
        const pressed = isDesktop ? from.get() : event.y;
        const index = rowAt(pressed);
        if (index < 0) return;
        const place = start.get() + index * step.get() - scroll.get();
        finger.set(event.y);
        from.set(pressed);
        grab.set(pressed - place);
        to.set(index);
        top.set(place);
        held.set(true);
        lift.set(withSpring(1, springs.release));
        runOnJS(begin)(index);
        runOnJS(scrollByEdge)(true);
      })
      .onUpdate((event) => {
        if (!held.get()) return;
        finger.set(event.y);
        follow();
      })
      // eslint-disable-next-line react-hooks/refs
      .onFinalize((event) => {
        if (!held.get()) return;
        held.set(false);
        landing.set(true);
        runOnJS(scrollByEdge)(false);
        const index = to.get();
        // Lands with the speed it was let go at.
        top.set(withSpring(start.get() + index * step.get() - scroll.get(), { ...LAND, velocity: event.velocityY }, () => {
          landing.set(false);
          runOnJS(finish)(index);
        }));
        lift.set(withSpring(0, LAND));
      });
    gesture.enabled(!fixed);
    return isDesktop ? gesture.activeOffsetY([-MOUSE_SLOP, MOUSE_SLOP]) : gesture.activateAfterLongPress(HOLD_MS);
  }, [fixed, begin, count, finger, finish, follow, from, grab, held, landing, lift, rowAt, scroll, scrollByEdge, start, step, to, top]);

  const liftedRow = useAnimatedStyle(() => ({
    transform: [{ translateY: top.get() }, { scale: reduced ? 1 : 1 + LIFT * lift.get() }],
  }));

  const measureHeader = (event: LayoutChangeEvent) => start.set(paddingTop + event.nativeEvent.layout.height);
  const measureRow = useCallback((event: LayoutChangeEvent) => step.set(event.nativeEvent.layout.height), [step]);
  const measureList = (event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        ref={box}
        collapsable={false}
        onLayout={measureList}
        style={[{ flex: 1, overflow: 'hidden' }, style]}
        {...onClickCapture((event) => {
          // It comes with the button going up, while the row is still landing.
          if (!drag) return;
          event.stopPropagation();
          event.preventDefault();
        })}>
        <Animated.FlatList
          ref={list}
          data={shown}
          keyExtractor={(song) => song.id}
          extraData={drag?.song.id}
          itemLayoutAnimation={GLIDE}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(_, size) => content.set(size)}
          scrollEnabled={!drag}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop, paddingBottom }}
          ListHeaderComponent={<View onLayout={measureHeader}>{header}</View>}
          ListFooterComponent={footer}
          ListEmptyComponent={empty}
          renderItem={({ item, index }) => (
            <View onLayout={index === 0 ? measureRow : undefined} style={{ opacity: item.id === drag?.song.id ? 0 : 1 }}>
              {renderSong(item, index)}
            </View>
          )}
        />
        {fade ? <ScrollEdges color={fade} scroll={scroll} height={height} content={content} /> : null}
        {drag ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }, liftedRow]}>
            <View style={liftedStyle}>{renderSong(drag.song, 0)}</View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}
