/**
 * Scrubber — the thin slider for the song and the volume. It thickens and shows
 * its knob under the pointer, follows a drag exactly, and answers the arrow keys.
 */

import { useEffect, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { touch, useHover } from '@/components/desktop/useHover';
import { Text } from '@/components/ui/Text';
import { springs } from '@/design/motion';
import { colors, rounded, shadows } from '@/design/tokens';
import { clamp, desktopStyle } from '@/desktop/shell';

const KNOB = 12;
const TRACK = 4;

export interface ScrubberProps {
  label: string;
  /** 0 to 1. */
  value: number;
  /** While dragging. */
  onSlide?: (value: number) => void;
  /** When let go. */
  onCommit?: (value: number) => void;
  /** How far an arrow key moves it. */
  step?: number;
  /** Words for a place on the track, shown above the pointer. */
  describe?: (value: number) => string;
}

export function Scrubber({ label, value, onSlide, onCommit, step = 0.05, describe }: ScrubberProps) {
  const { over, handlers } = useHover();
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [pointed, setPointed] = useState(0);
  const left = useSharedValue(0);
  const at = (pageX: number) => clamp((pageX - left.get()) / (width || 1), 0, 1);

  const slide = (next: number) => {
    setDrag(next);
    setPointed(next);
    onSlide?.(next);
  };
  // Made each render, so it always sees the current width and callbacks.
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      left.set(e.nativeEvent.pageX - e.nativeEvent.locationX);
      slide(at(e.nativeEvent.pageX));
    },
    onPanResponderMove: (e) => slide(at(e.nativeEvent.pageX)),
    onPanResponderRelease: (e) => {
      setDrag(null);
      onCommit?.(at(e.nativeEvent.pageX));
    },
    onPanResponderTerminate: () => setDrag(null),
  });

  const lively = over || drag !== null;
  const swell = useSharedValue(0);
  useEffect(() => {
    swell.set(withSpring(drag !== null ? 1.25 : lively ? 1 : 0, springs.release));
  }, [drag, lively, swell]);
  const knob = useAnimatedStyle(() => ({ transform: [{ scale: swell.get() }] }));
  const track = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + swell.get() * 0.4 }] }));

  const shown = drag ?? clamp(value, 0, 1);
  const keys = touch ? null : {
    tabIndex: 0,
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
      if (!by) return;
      e.preventDefault();
      const next = clamp(shown + by, 0, 1);
      onSlide?.(next);
      onCommit?.(next);
    },
    onPointerMove: (e: { nativeEvent: { offsetX: number } }) => {
      if (drag === null && width) setPointed(clamp(e.nativeEvent.offsetX / width, 0, 1));
    },
  } as object;

  return (
    <View
      {...handlers}
      {...responder.panHandlers}
      {...keys}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)}
      aria-valuetext={describe?.(shown)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[{ height: touch ? 32 : 20, justifyContent: 'center' }, desktopStyle({ cursor: 'pointer' })]}>
      <Animated.View pointerEvents="none" style={[{ height: TRACK, borderRadius: rounded.pill, backgroundColor: colors.hairlineStrong, overflow: 'hidden' }, track]}>
        <View style={{ width: `${shown * 100}%`, height: '100%', backgroundColor: colors.ink }} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: `${shown * 100}%`, marginLeft: -KNOB / 2, width: KNOB, height: KNOB, borderRadius: rounded.full, backgroundColor: colors.ink, ...shadows.card }, knob]}
      />
      {describe && lively && width ? (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: touch ? 30 : 22, left: `${pointed * 100}%`, width: 80, marginLeft: -40, alignItems: 'center' }}>
          <View style={{ backgroundColor: colors.canvasDeep, borderRadius: rounded.sm, paddingHorizontal: 8, paddingVertical: 4 }}>
            <Text variant="caption" color="onDark" style={{ fontVariant: ['tabular-nums'] }}>
              {describe(pointed)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
