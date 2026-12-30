/** HeartPop — a heart that dips and springs back when it fills. */

import { Heart } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { springs, timings } from '@/design/motion';

export function HeartPop({ liked, size = 22, color, idleColor = color }: { liked: boolean; size?: number; color: string; idleColor?: string }) {
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();
  const was = useRef(liked);

  // Only a change pops; a heart that is already filled appears at rest.
  useEffect(() => {
    if (liked && !was.current && !reduced) {
      scale.value = withSequence(withTiming(0.7, timings.press), withSpring(1, springs.pop));
    }
    was.current = liked;
  }, [liked, reduced, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={style}>
      <Heart size={size} color={liked ? color : idleColor} fill={liked ? color : 'transparent'} />
    </Animated.View>
  );
}
