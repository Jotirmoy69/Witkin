/**
 * The player's play button: a pill with five thin bars that dance while music plays and lie
 * flat when it is paused. It stretches with a bounce while it is touched or pointed at.
 *
 * After "Music toggle btn" (Skiper 25) by Gxuri, Skiper UI: https://skiper-ui.com/v1/skiper25
 */

import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { IconSwap } from '@/components/ui/IconSwap';
import { springs } from '@/design/motion';
import { colors, rounded } from '@/design/tokens';

const BARS = [0, 1, 2, 3, 4];
/** Of a bar's full height. */
const FLAT = 0.28;
const STEPS = 14;
/** Each step swings a little past its height, like the original's loose springs. */
const SWING = Easing.out(Easing.back(1.8));

export function WavePill({ size, playing, waiting, lively }: { size: number; playing: boolean; waiting: boolean; /** Touched, or under the pointer. */ lively: boolean }) {
  const stretch = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    stretch.set(withSpring(lively && !reduced ? 1 : 0, springs.stretch));
  }, [lively, reduced, stretch]);

  // It grows over its surroundings, so the buttons beside it stay where they are.
  const pill = useAnimatedStyle(() => {
    const width = size * (1 + 0.34 * stretch.get());
    const height = size * (1 + 0.16 * stretch.get());
    return { width, height, left: (size - width) / 2, top: (size - height) / 2 };
  });
  const width = Math.max(2, Math.round(size * 0.035));

  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Animated.View style={[{ position: 'absolute', borderRadius: rounded.full, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }, pill]}>
        <IconSwap id={waiting ? 'wait' : 'wave'}>
          {waiting ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Math.round(size * 0.065), height: size * 0.42 }}>
              {BARS.map((bar) => (
                <Bar key={bar} playing={playing} width={width} height={size * 0.36} />
              ))}
            </View>
          )}
        </IconSwap>
      </Animated.View>
    </View>
  );
}

const randomLevels = () => Array.from({ length: STEPS }, () => 0.25 + Math.random() * 0.75);

function Bar({ playing, width, height }: { playing: boolean; width: number; height: number }) {
  const [levels] = useState(randomLevels);
  const level = useSharedValue(FLAT);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (playing && !reduced) {
      const to = (value: number) => withTiming(value, { duration: 130, easing: SWING });
      const [first, ...rest] = levels;
      // Ends where it began, so nothing jumps when it starts over.
      level.set(withSequence(to(first), withRepeat(withSequence(...rest.map(to), to(first)), -1)));
    } else level.set(withSpring(playing ? levels[0] : FLAT, springs.smooth));
    return () => cancelAnimation(level);
  }, [playing, reduced, level, levels]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: level.get() }] }));
  return <Animated.View style={[{ width, height, borderRadius: width / 2, backgroundColor: colors.onPrimary }, style]} />;
}
