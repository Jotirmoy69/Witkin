/** The round Play button that rises out of a cover when it is pointed at, and stays while its list plays. */

import { Pause, Play } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { IconSwap } from '@/components/ui/IconSwap';
import { PressableScale } from '@/components/ui/PressableScale';
import { springs, timings } from '@/design/motion';
import { colors, rounded, shadows } from '@/design/tokens';

export function PlayFab({ label, shown, playing, loading, size = 46, onPress }: {
  label: string;
  shown: boolean;
  playing: boolean;
  loading: boolean;
  size?: number;
  onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const visible = shown || playing || loading;
  const rise = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    rise.set(visible && !reduced ? withSpring(1, springs.release) : withTiming(visible ? 1 : 0, timings.fade));
  }, [visible, reduced, rise]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, rise.get()),
    transform: [{ translateY: reduced ? 0 : (1 - rise.get()) * 10 }],
  }));

  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={style}>
      <PressableScale
        scale={0.9}
        accessibilityRole="button"
        accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${label}`}
        onPress={onPress}
        style={{ width: size, height: size, borderRadius: rounded.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, ...shadows.card }}>
        <IconSwap id={loading ? 'wait' : playing ? 'pause' : 'play'}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : playing ? (
            <Pause size={size * 0.42} color={colors.onPrimary} fill={colors.onPrimary} />
          ) : (
            <Play size={size * 0.42} color={colors.onPrimary} fill={colors.onPrimary} style={{ marginLeft: 2 }} />
          )}
        </IconSwap>
      </PressableScale>
    </Animated.View>
  );
}
