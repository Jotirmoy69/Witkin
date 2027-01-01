/**
 * PressableScale — a Pressable that sinks the moment a finger lands and springs
 * back on release. `usePressScale` gives the same feel to a wrapper whose touch
 * target is one of its children (e.g. a song row).
 */

import {
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AT_ONCE } from '@/components/desktop/useHover';
import { squircle } from '@/components/ui/Squircle';
import { springs, timings } from '@/design/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function usePressScale({ scale = 0.96, dim = 0.85, style }: { scale?: number; dim?: number; style?: StyleProp<ViewStyle> } = {}) {
  const pressed = useSharedValue(0);
  const reduced = useReducedMotion();
  const flat = StyleSheet.flatten(style) ?? {};
  // The animated style replaces these two, so carry the caller's values through.
  const baseOpacity = typeof flat.opacity === 'number' ? flat.opacity : 1;
  const baseTransform = Array.isArray(flat.transform) ? flat.transform : [];

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: baseOpacity * (1 - (1 - dim) * pressed.value),
    transform: [...baseTransform, { scale: reduced ? 1 : 1 - (1 - scale) * pressed.value }] as ViewStyle['transform'] & object,
  }));

  return {
    animatedStyle,
    pressIn: () => {
      pressed.value = withTiming(1, timings.press);
    },
    pressOut: () => {
      pressed.value = withSpring(0, springs.release);
    },
  };
}

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: React.ReactNode;
  style?: PressableProps['style'];
  /** Size while held, relative to rest. */
  scale?: number;
  /** Opacity while held. */
  dim?: number;
}

export function PressableScale({ children, style, scale, dim, onPressIn, onPressOut, disabled, ...rest }: PressableScaleProps) {
  // Press feedback is animated here, so a style function only ever sees the resting state.
  const resolved = typeof style === 'function' ? style({ pressed: false } as PressableStateCallbackType) : style;
  const box = squircle(resolved);
  const press = usePressScale({ scale, dim, style: box.style });

  return (
    <AnimatedPressable
      {...AT_ONCE}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        press.pressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        press.pressOut();
        onPressOut?.(e);
      }}
      style={[box.style, press.animatedStyle]}
      {...rest}>
      {box.fill}
      {children}
    </AnimatedPressable>
  );
}
