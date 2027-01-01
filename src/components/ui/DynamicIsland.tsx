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

import { eased, springs, timings } from '@/design/motion';
import { colors, rounded, shadows, spacing, themed } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { barIsland, desktopStyle, SHELL } from '@/desktop/shell';
import { useIslandTop } from '@/hooks/useIslandTop';
import { useDesktopLayout, useWindowInsets } from '@/hooks/useResponsive';
import { COMPACT, WINDOW_ISLAND } from '@/lib/islandPlace';
import { useStudioStore } from '@/store/studioStore';

/** At rest: a little narrower than an iPhone 17 Pro Max's on a phone, and as wide as it in the Windows app. */
const PILL = isDesktop ? { width: WINDOW_ISLAND.resting, height: COMPACT.height } : { width: 104, height: 37 };
/** In the middle of the Windows app's top bar. */
const IN_BAR = (SHELL.top - COMPACT.height) / 2;
const MAX_WIDTH = 420;
/** Under it the window is dragged by its top bar, which would swallow a click. */
const HELD = desktopStyle({ WebkitAppRegion: 'no-drag' });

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

/** The same two for the Windows app. */
const UNFURL = eased((p) => ({ opacity: p, transform: [{ translateY: 8 * (p - 1) }, { scale: 0.9 + 0.1 * p }] })).duration(260);
const TUCK = eased((p) => ({ opacity: 1 - p, transform: [{ translateY: -6 * p }, { scale: 1 - 0.1 * p }] })).duration(80);

export interface DynamicIslandProps {
  viewKey: string | null;
  /** Goes round the camera, where an iPhone keeps its island, on a screen that has one in the middle. */
  compact?: boolean;
  /** The one that is always there, rather than a dialog's own. */
  host?: boolean;
  /** The content; it receives the widest the island can be on this screen. */
  children: (maxWidth: number) => ReactNode;
}

export function DynamicIsland({ viewKey, compact = false, host = false, children }: DynamicIslandProps) {
  const insets = useWindowInsets();
  const roomy = useDesktopLayout();
  const window = useWindowDimensions();
  const reduced = useReducedMotion();
  const dark = useStudioStore((s) => s.settings.darkMode);
  const maxWidth = Math.min(window.width - spacing.base * 2, MAX_WIDTH);
  const open = viewKey !== null;

  const [size, setSize] = useState(PILL);
  const roundCamera = useIslandTop();
  // With no camera to go round, it hangs under the status bar like the rest.
  const resting = isDesktop ? IN_BAR : ((compact ? roundCamera : null) ?? insets.top + spacing.xs);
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

  // The search box in the same top edge makes room for a small one.
  useEffect(() => {
    if (!roomy || !host) return;
    const aside = open && compact;
    if (aside) barIsland.half.set(barIsland.shown.get() === 0 ? size.width / 2 : withSpring(size.width / 2, springs.smooth));
    barIsland.shown.set(withSpring(aside ? 1 : 0, springs.smooth));
  }, [roomy, host, open, compact, size.width]);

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
    // As a prop too: on web an animated view drops `box-none` from its style, and would catch every click up here.
    <Animated.View pointerEvents="box-none" style={[styles.wrap, placeStyle]}>
      <Animated.View style={[styles.shell, dark && lifted.shell, HELD, shellStyle, !open && styles.closed]}>
        {/* A fixed width, so content is measured at its own size, not the shell's. */}
        <View style={[styles.stage, { width: maxWidth }]}>
          {open ? (
            <Animated.View
              key={viewKey}
              onLayout={measure}
              entering={reduced ? FadeIn.duration(150) : isDesktop ? UNFURL : unfurl}
              exiting={reduced ? FadeOut.duration(100) : isDesktop ? TUCK : tuck}>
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
