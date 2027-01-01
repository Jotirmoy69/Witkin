/**
 * ThemeReveal — the theme change as a circle opening out of the switch.
 *
 * A picture of the old theme covers the app while the screens redraw underneath it, then a
 * picture of the new theme grows over that as a circle. The redraw is the slow part, so it
 * happens out of sight with a spinner in an island, and the circle only moves transforms,
 * on the UI thread. The Windows app has its own, in the `.web` file.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { scheduleOnRN } from 'react-native-worklets';

import { fonts } from '@/design/tokens';
import { useStudioStore } from '@/store/studioStore';

/** The circle starts as a dot, not at nothing: its contents are scaled by the inverse. */
const DOT = 0.02;

interface Shot {
  x: number;
  y: number;
  old: string;
  next?: string;
  width: number;
  height: number;
  /** The old theme is the dark one, so the island over it has to be light. */
  onDark: boolean;
}

let reveal: ((x: number, y: number) => void) | null = null;

/** Flip the theme, opening it from a point on the screen. */
export function switchTheme(x: number, y: number) {
  if (reveal) reveal(x, y);
  else useStudioStore.getState().toggleDarkMode();
}

/** Only the Windows app has a frame to colour. */
export function paintFrame() {}

const nextPaint = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 60))));

export function ThemeReveal({ children }: { children: ReactNode }) {
  const app = useRef<View>(null);
  const size = useRef({ width: 0, height: 0 });
  const shown = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const grow = useSharedValue(DOT);
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();

  const finish = useCallback(() => {
    busy.current = false;
    setShot((last) => {
      if (last) {
        releaseCapture(last.old);
        if (last.next) releaseCapture(last.next);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    const flip = () => useStudioStore.getState().toggleDarkMode();
    // Resolves once the picture is on screen; the timeout only guards against a lost event.
    const onScreen = () =>
      new Promise<void>((done) => {
        shown.current = done;
        setTimeout(done, 700);
      });
    const picture = () => captureRef(app, { format: 'jpg', quality: 0.92, result: 'tmpfile' });

    reveal = async (x, y) => {
      if (busy.current) return;
      // Reduced motion asks for none of this.
      if (still) return flip();
      busy.current = true;
      let flipped = false;
      try {
        const old = await picture();
        const { width, height } = size.current;
        const onDark = useStudioStore.getState().settings.darkMode;
        const covered = onScreen();
        setShot({ x, y, old, width, height, onDark });
        await covered;
        flip();
        flipped = true;
        await nextPaint();
        const next = await picture();
        const ready = onScreen();
        grow.set(DOT);
        setShot({ x, y, old, next, width, height, onDark });
        await ready;
        grow.set(
          withTiming(1, { duration: 550, easing: Easing.bezier(0.4, 0, 0.2, 1) }, () => {
            scheduleOnRN(finish);
          }),
        );
      } catch {
        if (!flipped) flip();
        finish();
      }
    };
    return () => {
      reveal = null;
    };
  }, [still, grow, finish]);

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: grow.get() }] }));
  const counter = useAnimatedStyle(() => ({ transform: [{ scale: 1 / grow.get() }] }));

  const width = shot?.width ?? 0;
  const height = shot?.height ?? 0;
  // Far enough to reach the farthest corner.
  const radius = shot ? Math.ceil(Math.hypot(Math.max(shot.x, width - shot.x), Math.max(shot.y, height - shot.y))) : 0;
  const picture = (uri: string, left: number, top: number) => (
    <Image source={{ uri }} fadeDuration={0} onLoad={() => shown.current?.()} style={{ position: 'absolute', left, top, width, height }} />
  );

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(e) => {
        size.current = e.nativeEvent.layout;
      }}>
      <View ref={app} collapsable={false} style={{ flex: 1 }}>
        {children}
      </View>
      {shot ? (
        <View style={StyleSheet.absoluteFill}>
          {picture(shot.old, 0, 0)}
          {shot.next ? (
            <Animated.View
              style={[
                { position: 'absolute', left: shot.x - radius, top: shot.y - radius, width: radius * 2, height: radius * 2, borderRadius: radius, overflow: 'hidden' },
                circle,
              ]}>
              <Animated.View style={[{ width: radius * 2, height: radius * 2 }, counter]}>
                {picture(shot.next, radius - shot.x, radius - shot.y)}
              </Animated.View>
            </Animated.View>
          ) : (
            <View style={[styles.island, { top: insets.top + 6, backgroundColor: shot.onDark ? '#f5f3f1' : '#000000' }]} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={shot.onDark ? '#0a0a0a' : '#ffffff'} />
              <Text style={[styles.label, { color: shot.onDark ? '#0a0a0a' : '#ffffff' }]}>Switching theme</Text>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  island: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 37,
    paddingHorizontal: 16,
    borderRadius: 19,
    // Lifts it off the page in either theme.
    elevation: 6,
  },
  label: { fontFamily: fonts.interMedium, fontSize: 13, letterSpacing: -0.08 },
});
