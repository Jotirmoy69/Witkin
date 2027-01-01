/**
 * Switch — the iOS switch in the app's colours. The knob springs across, widens
 * while held, and can be redirected mid-flight.
 */

import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/design/motion';
import { colors, rounded } from '@/design/tokens';
import { haptics } from '@/lib/haptics';

const WIDTH = 51;
const HEIGHT = 31;
const KNOB = 27;
const STRETCH = 6;
const INSET = (HEIGHT - KNOB) / 2;

export function Switch({ value, onValueChange, label }: { value: boolean; onValueChange: (v: boolean) => void; label: string }) {
  const on = useSharedValue(value ? 1 : 0);
  const held = useSharedValue(0);

  useEffect(() => {
    on.value = withSpring(value ? 1 : 0, springs.smooth);
  }, [value, on]);

  // Copied out: a worklet freezes any object it captures, and the theme rewrites `colors`.
  const { switchOff, accent, knobOff, knobOn } = colors;
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [switchOff, accent]),
  }));
  const knob = useAnimatedStyle(() => {
    const width = KNOB + held.value * STRETCH;
    const backgroundColor = interpolateColor(on.value, [0, 1], [knobOff, knobOn]);
    return { width, backgroundColor, transform: [{ translateX: on.value * (WIDTH - INSET * 2 - width) }] };
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={10}
      onPressIn={() => {
        held.value = withSpring(1, springs.release);
      }}
      onPressOut={() => {
        held.value = withSpring(0, springs.release);
      }}
      onPress={() => {
        haptics.toggle(!value);
        onValueChange(!value);
      }}>
      <Animated.View style={[{ width: WIDTH, height: HEIGHT, borderRadius: rounded.pill, padding: INSET }, track]}>
        <Animated.View
          style={[{ height: KNOB, borderRadius: rounded.pill, boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.22)' }, knob]}
        />
      </Animated.View>
    </Pressable>
  );
}

export default Switch;
