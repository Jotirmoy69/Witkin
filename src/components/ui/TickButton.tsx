/**
 * TickButton — "got it". It sinks under the finger; letting go floods it with light
 * from the middle while the tick pops, and only then is the press reported.
 */

import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { springs, timings } from '@/design/motion';
import { colors, rounded, themed } from '@/design/tokens';
import { haptics } from '@/lib/haptics';

const SIZE = 44;
const MARK = 20;
/** Long enough to see the tick land. */
const REPORT_AFTER_MS = 420;

export function TickButton({ label, onPress, onTick }: { label: string; onPress: () => void; onTick?: () => void }) {
  const reduced = useReducedMotion();
  const [ticked, setTicked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const arrive = useSharedValue(reduced ? 1 : 0);
  const flood = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    // Last to arrive, so the eye ends on it.
    arrive.set(withDelay(220, withSpring(1, springs.islandContent)));
    return () => clearTimeout(timer.current);
  }, [arrive]);

  const press = () => {
    if (ticked) return;
    setTicked(true);
    onTick?.();
    haptics.success();
    flood.set(reduced ? withTiming(1, timings.fade) : withSpring(1, springs.smooth));
    if (!reduced) {
      pop.set(0.4);
      pop.set(withSpring(1, springs.pop));
    }
    timer.current = setTimeout(onPress, REPORT_AFTER_MS);
  };

  const arriveStyle = useAnimatedStyle(() => ({ opacity: arrive.get(), transform: [{ scale: 0.6 + arrive.get() * 0.4 }] }));
  const floodStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, flood.get() * 3), transform: [{ scale: reduced ? 1 : flood.get() }] }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  return (
    <Animated.View style={arriveStyle}>
      <PressableScale accessibilityRole="button" accessibilityLabel={label} hitSlop={8} scale={0.86} dim={1} onPress={press} style={styles.button}>
        <Animated.View style={[styles.flood, floodStyle]} />
        <Animated.View style={markStyle}>
          <Check size={MARK} strokeWidth={2.6} color={ticked ? colors.surfaceDark : colors.onDark} />
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: rounded.full,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  flood: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.full, backgroundColor: colors.onDark },
}));
