/**
 * NudgeHost — a button that is never used speaks up: a drop forms around its icon and a
 * box grows out of it, like liquid. Above everything else, so it is never cut off and can
 * be pressed on Android, where a view only feels touches inside its parent.
 */

import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale } from '@/components/ui/PressableScale';
import { useProfile } from '@/components/ui/ProfilePhoto';
import { Text } from '@/components/ui/Text';
import { springs, timings } from '@/design/motion';
import { colors, rounded, spacing } from '@/design/tokens';
import { gooeyPath, seed, tuck } from '@/lib/gooeyPath';
import { useAccountStore } from '@/store/accountStore';
import { useJamStore } from '@/store/jamStore';
import { anchors, NUDGES, useNudgeStore, type NudgeId } from '@/store/nudgeStore';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';
import { useSleepStore } from '@/store/sleepStore';
import { useTipStore } from '@/store/tipStore';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Music has to play this long first, and it asks once each time the app is opened. */
const LISTENED_MS = 60_000;
const CHECK_MS = 5000;
const STAY_MS = 9000;
const WIDTH = 304;
const CORNER = 20;
const NECK = 9;
/** Room in the drawing for the springs to overshoot. */
const SPARE = 16;

let counted = false;
let askedNow = false;

/** Used any other way too: a key, the song's menu, the headphones. */
function useUses() {
  useEffect(() => {
    const { use } = useNudgeStore.getState();
    const stops = [
      usePlayerStore.subscribe((s, before) => {
        if (s.shuffle !== before.shuffle) use('shuffle');
        if (s.repeat !== before.repeat) use('repeat');
      }),
      useShellStore.subscribe((s, before) => {
        if ((s.bigLyrics && !before.bigLyrics) || (s.panel === 'lyrics' && before.panel !== 'lyrics')) use('lyrics');
      }),
      useSleepStore.subscribe((s, before) => {
        if (s.picked && s.picked !== before.picked) use('sleep');
      }),
      useJamStore.subscribe((s, before) => {
        if (s.code && !before.code) use('jam');
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);
}

function useAsking() {
  useEffect(() => {
    let listened = 0;
    const timer = setInterval(() => {
      const nudges = useNudgeStore.getState();
      if (!useNudgeStore.persist.hasHydrated()) return;
      if (!counted) {
        counted = true;
        nudges.open();
      }
      if (askedNow || useNudgeStore.getState().opened < 2) return;
      if (usePlayerStore.getState().isPlaying) listened += CHECK_MS;
      // One thing at a time: not while a tip is told or the lyrics fill the window.
      if (listened < LISTENED_MS || useTipStore.getState().tip || useShellStore.getState().bigLyrics) return;
      nudges.ask();
      if (useNudgeStore.getState().asking) askedNow = true;
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, []);
}

interface Spot {
  id: NudgeId;
  x: number;
  y: number;
  r: number;
  /** The size of the layer this is drawn in. */
  room: { width: number; height: number };
}

export function NudgeHost() {
  useUses();
  useAsking();
  const asking = useNudgeStore((s) => s.asking);
  const host = useRef<View>(null);
  // Kept while it shrinks back into its button.
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    if (!asking) return;
    anchors.get(asking)?.view.current?.measureInWindow((x, y, width, height) => {
      host.current?.measureInWindow((left, top, roomWidth, roomHeight) => {
        if (width && useNudgeStore.getState().asking === asking) setSpot({ id: asking, x: x - left + width / 2, y: y - top + height / 2, r: Math.max(17, Math.min(width, height) / 2), room: { width: roomWidth, height: roomHeight } });
      });
    });
  }, [asking]);

  // Its button has moved.
  const { width, height } = useWindowDimensions();
  useEffect(() => () => useNudgeStore.getState().hide(), [width, height]);

  return (
    <View ref={host} collapsable={false} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {spot ? <Bubble key={spot.id} spot={spot} leaving={asking !== spot.id} onGone={() => setSpot(null)} /> : null}
    </View>
  );
}

function Bubble({ spot, leaving, onGone }: { spot: Spot; leaving: boolean; onGone: () => void }) {
  const { id, x, y, r, room } = spot;
  const still = useReducedMotion();
  const signedIn = useAccountStore((s) => s.email !== null);
  const name = useProfile().name.split(/\s+/)[0];
  const [words] = useState(() => {
    const { used, asked } = useNudgeStore.getState();
    // Never touched, it introduces itself first; after that, and once used and left, it was forgotten.
    const fresh = !used[id] && (asked[id]?.times ?? 1) === 1;
    return fresh ? (signedIn && name ? `${name}, do you know I am here?` : 'Do you know I am here?') : 'You forgot me, bro.';
  });
  const [tall, setTall] = useState(0);
  const anchor = anchors.get(id);
  const [Icon] = useState(() => anchor?.icon);

  // Towards the middle of the window, except beside Play, which must not be covered.
  const outwards = id === 'repeat' ? 1 : id === 'shuffle' ? -1 : 0;
  const fits = outwards === 1 ? x + WIDTH < room.width : x > WIDTH;
  const sx = outwards && fits ? outwards : x > room.width / 2 ? -1 : 1;
  const sy = y > room.height / 2 ? -1 : 1;
  const edge = tuck(r);

  const drop = useSharedValue(0);
  const width = useSharedValue(seed(r).width);
  const height = useSharedValue(seed(r).height);
  const shown = useSharedValue(0);
  const fade = useSharedValue(0);

  // The drop first, then up out of it, then wide: each part follows the one before.
  useEffect(() => {
    if (!tall) return;
    if (still) {
      drop.set(1);
      width.set(WIDTH);
      height.set(tall);
      shown.set(1);
      fade.set(withTiming(1, timings.fade));
      return;
    }
    fade.set(1);
    drop.set(withSpring(1, springs.release));
    height.set(withDelay(160, withSpring(tall, { ...springs.island, duration: 650 })));
    width.set(withDelay(250, withSpring(WIDTH, { ...springs.island, duration: 700 })));
    shown.set(withDelay(430, withTiming(1, timings.fade)));
  }, [tall, still, drop, width, height, shown, fade]);

  useEffect(() => {
    if (!leaving) return;
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(onGone);
    };
    if (still) return fade.set(withTiming(0, timings.fade, done));
    // Back the way it came.
    const small = seed(r);
    shown.set(withTiming(0, timings.press));
    width.set(withSpring(small.width, springs.smooth));
    height.set(withDelay(60, withSpring(small.height, springs.smooth)));
    drop.set(withDelay(300, withTiming(0, timings.exit, done)));
  }, [leaving, still, r, onGone, drop, width, height, shown, fade]);

  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || leaving) return;
    const timer = setTimeout(() => useNudgeStore.getState().hide(), STAY_MS);
    return () => clearTimeout(timer);
  }, [held, leaving]);

  // The drawing, just large enough, with the button's middle at (cx, cy).
  const box = { width: WIDTH + r + SPARE * 2, height: tall + r * 2 + SPARE * 2 };
  const cx = sx === 1 ? r + SPARE : box.width - r - SPARE;
  const cy = sy === 1 ? r + SPARE : box.height - r - SPARE;

  const shape = useAnimatedProps(() => ({
    d: gooeyPath({ cx, cy, r: r * drop.get(), width: width.get() * Math.min(1, drop.get()), height: height.get() * Math.min(1, drop.get()), sx, sy, corner: CORNER, neck: NECK }),
  }));
  const whole = useAnimatedStyle(() => ({ opacity: fade.get() }));
  const icon = useAnimatedStyle(() => ({ opacity: Math.min(1, drop.get()), transform: [{ scale: Math.max(0.01, drop.get()) }] }));
  const text = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: 0.94 + 0.06 * shown.get() }] }));

  const side = (sign: 1 | -1, at: number, size: number) => (sign === 1 ? at - edge : at + edge - size);
  const hold = { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false) };

  return (
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, whole]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: x - cx, top: y - cy, ...box }}>
        <Svg width={box.width} height={box.height}>
          <AnimatedPath animatedProps={shape} fill={colors.ink} />
        </Svg>
        <Animated.View style={[{ position: 'absolute', left: cx - r, top: cy - r, width: r * 2, height: r * 2, alignItems: 'center', justifyContent: 'center' }, icon]}>
          {Icon ? <Icon size={18} color={colors.onPrimary} /> : null}
        </Animated.View>
      </View>
      <Animated.View
        {...hold}
        accessibilityLiveRegion="polite"
        onLayout={(e) => setTall(Math.round(e.nativeEvent.layout.height))}
        style={[
          {
            position: 'absolute',
            left: side(sx, x, WIDTH),
            // Starts where the button's drop ends, so the words never lie under its icon.
            ...(sy === -1 ? { bottom: room.height - y + edge } : { top: y + edge }),
            width: WIDTH,
            flexDirection: 'row',
            alignItems: 'flex-start',
            paddingTop: spacing.sm + (sy === 1 ? r - edge : 0),
            paddingBottom: spacing.sm + (sy === -1 ? r - edge : 0),
            paddingLeft: spacing.base,
            paddingRight: spacing.xs,
          },
          text,
        ]}>
        <PressableScale
          scale={0.97}
          accessibilityRole="button"
          accessibilityLabel={`${words} ${NUDGES[id]}`}
          onPress={() => {
            useNudgeStore.getState().use(id);
            anchor?.press();
          }}
          style={{ flex: 1, gap: 2 }}>
          <Text variant="titleSm" color="onPrimary">
            {words}
          </Text>
          <Text variant="caption" color="onPrimary" style={{ opacity: 0.7 }}>
            {NUDGES[id]}
          </Text>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={() => useNudgeStore.getState().hide()}
          style={{ width: 28, height: 28, borderRadius: rounded.full, alignItems: 'center', justifyContent: 'center' }}>
          <X size={15} color={colors.onPrimary} />
        </PressableScale>
      </Animated.View>
    </Animated.View>
  );
}
