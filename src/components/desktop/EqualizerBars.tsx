/** Three bars that dance beside the song that is playing, and rest when it is paused. */

import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { springs } from '@/design/motion';
import { colors, rounded } from '@/design/tokens';

/** Uneven on purpose, so the bars never fall into step. */
const BARS = [
  { rest: 0.35, peak: 1, time: 420 },
  { rest: 0.25, peak: 0.75, time: 310 },
  { rest: 0.45, peak: 0.95, time: 530 },
];

export function EqualizerBars({ playing, size = 14, color = colors.ink }: { playing: boolean; size?: number; color?: string }) {
  return (
    <View accessibilityLabel={playing ? 'Playing' : 'Paused'} style={{ width: size, height: size, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      {BARS.map((bar) => (
        <Bar key={bar.time} {...bar} playing={playing} size={size} color={color} />
      ))}
    </View>
  );
}

function Bar({ rest, peak, time, playing, size, color }: (typeof BARS)[number] & { playing: boolean; size: number; color: string }) {
  const level = useSharedValue(rest);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (playing && !reduced) level.set(withRepeat(withTiming(peak, { duration: time, easing: Easing.inOut(Easing.quad) }), -1, true));
    else level.set(withSpring(rest, springs.smooth));
    return () => cancelAnimation(level);
  }, [playing, reduced, level, rest, peak, time]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: level.get() }] }));
  return <Animated.View style={[{ width: size * 0.22, height: size, borderRadius: rounded.xs / 2, backgroundColor: color, transformOrigin: 'bottom' }, style]} />;
}
