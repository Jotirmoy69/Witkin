/**
 * DynamicIsland - a dark pill under the status bar that grows to fit whatever it
 * is showing and shrinks away again. Ported from beui.dev's web component.
 *
 * Give `viewKey` a new value to swap the content; null closes the island.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { springs, timings } from '@/design/motion';
import { colors, rounded, shadows, spacing, themed } from '@/design/tokens';
import { useStudioStore } from '@/store/studioStore';

const PILL = { width: 126, height: 37 };
/** The height of the compact island, which sits up in the status bar. */
const COMPACT_HEIGHT = 36.67;
/**
 * A status bar taller than this is making room for a camera in the screen. A shorter one
 * (24 or 25 without a camera there) is too small to hold the compact island.
 */
const CUTOUT_BAR = 28;
const MAX_WIDTH = 420;

/** Content unfurls downward out of the pill... */
function unfurl() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -8 }, { scale: 0.9 }] },
    animations: {
      opacity: withSpring(1, springs.islandContent),
      transform: [
        { translateY: withSpring(0, springs.islandContent) },
        { scale: withSpring(1, springs.islandContent) },
      ],
    },
  };
}

/** ...and is sucked back up into it, quickly, before the shell can clip it. */
function tuck() {
  'worklet';
  const quick = { duration: 80 };
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
    animations: {
      opacity: withTiming(0, quick),
      transform: [{ translateY: withTiming(-6, quick) }, { scale: withTiming(0.9, quick) }],
    },
  };
}

export interface DynamicIslandProps {
  viewKey: string | null;
  /** Sits in the status bar, where an iPhone keeps its island, on a screen with a cutout. */
  compact?: boolean;
  /** The content; it receives the widest the island can be on this screen. */
  children: (maxWidth: number) => ReactNode;
}

export function DynamicIsland({ viewKey, compact = false, children }: DynamicIslandProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduced = useReducedMotion();
  const dark = useStudioStore((s) => s.settings.darkMode);
  const maxWidth = Math.min(window.width - spacing.base * 2, MAX_WIDTH);
  const open = viewKey !== null;

  const [size, setSize] = useState(PILL);
  // The compact island wraps the camera. With none to wrap, it hangs under the status bar like the rest.
  const resting =
    compact && insets.top > CUTOUT_BAR ? Math.max(spacing.xxs, (insets.top - COMPACT_HEIGHT) / 2) : insets.top + spacing.xs;
  const top = useSharedValue(resting);
  const width = useSharedValue(PILL.width);
  const height = useSharedValue(PILL.height);
  const opacity = useSharedValue(0);

  const measure = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout;
    setSize({ width: next.width, height: next.height });
  }, []);

  useEffect(() => {
    const target = open ? size : PILL;
    width.value = reduced ? target.width : withSpring(target.width, springs.island);
    height.value = reduced ? target.height : withSpring(target.height, springs.island);
    // On closing, let it shrink to the pill before it fades.
    opacity.value = open ? withTiming(1, timings.fade) : withDelay(250, withTiming(0, timings.fade));
  }, [open, size, reduced, width, height, opacity]);

  useEffect(() => {
    // Closing keeps its place, so the pill does not drop as it fades.
    if (open) top.value = reduced ? resting : withSpring(resting, springs.island);
  }, [open, resting, reduced, top]);

  const placeStyle = useAnimatedStyle(() => ({ top: top.value }));
  const shellStyle = useAnimatedStyle(() => ({
    width: width.value,
    height: height.value,
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.wrap, placeStyle]}>
      <Animated.View style={[styles.shell, dark && lifted.shell, shellStyle, !open && styles.closed]}>
        {/* A fixed width, so content is measured at its own size, not the shell's. */}
        <View style={[styles.stage, { width: maxWidth }]}>
          {open ? (
            <Animated.View
              key={viewKey}
              onLayout={measure}
              entering={reduced ? FadeIn.duration(150) : unfurl}
              exiting={reduced ? FadeOut.duration(100) : tuck}>
              {children(maxWidth)}
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 100, pointerEvents: 'box-none' },
  shell: {
    alignItems: 'center',
    overflow: 'hidden',
    // The platform clamps this to half the height, so the pill becomes a card by itself.
    borderRadius: rounded.xxl,
    backgroundColor: colors.surfaceDark,
    ...shadows.float,
  },
  closed: { pointerEvents: 'none' },
  // Absolute, or Android cuts wrapped text to the height the shell has before it grows.
  stage: { position: 'absolute', top: 0, minHeight: PILL.height, alignItems: 'center' },
}));

// A black pill vanishes into the dark page, so there it is lifted to a grey with a lit rim.
const lifted = StyleSheet.create({
  shell: { backgroundColor: '#2c2b29', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.34)' },
});
