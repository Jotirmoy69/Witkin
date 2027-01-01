/** One line of timed lyrics: it grows and lights up while it is sung. */

import { memo, useEffect } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { springs, timings } from '@/design/motion';
import { colors, fonts, spacing } from '@/design/tokens';

/** Words large enough to read across a room, in the colours of the cover. */
export interface LyricsLook {
  size: number;
  tint: string;
  /** Room on the left and right. */
  side: number;
}

const DIM = { active: 1, past: 0.28, next: 0.45 } as const;
const DIM_LARGE = { active: 1, past: 0.5, next: 1 } as const;

export const lyricsFont = (look?: LyricsLook) =>
  look ? { fontFamily: fonts.displayBold, fontSize: look.size, lineHeight: Math.round(look.size * 1.22), letterSpacing: -look.size * 0.02 } : null;

export const LyricsLine = memo(function LyricsLine({
  index,
  text,
  time,
  state,
  look,
  onPress,
  onPlace,
}: {
  index: number;
  text: string;
  time: number;
  state: keyof typeof DIM;
  look?: LyricsLook;
  onPress: (time: number) => void;
  onPlace: (index: number, e: LayoutChangeEvent) => void;
}) {
  const reduced = useReducedMotion();
  const dim = (look ? DIM_LARGE : DIM)[state];
  const sung = state === 'active' ? 1 : 0;
  const opacity = useSharedValue<number>(dim);
  const light = useSharedValue(sung);
  useEffect(() => {
    opacity.set(withTiming(dim, timings.fade));
    light.set(withSpring(sung, springs.smooth));
  }, [dim, sung, opacity, light]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: reduced ? 1 : 0.94 + light.get() * 0.06 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  const words = text || '♪';

  return (
    <View onLayout={(e) => onPlace(index, e)}>
      <PressableScale
        scale={0.98}
        dim={0.7}
        accessibilityRole="button"
        accessibilityLabel={text || 'Instrumental break'}
        accessibilityState={{ selected: state === 'active' }}
        onPress={() => onPress(time)}
        style={{ paddingVertical: look ? look.size * 0.3 : spacing.xs }}>
        <Animated.View style={[{ transformOrigin: 'left center' }, style]}>
          <Text variant="displaySm" style={[{ color: look ? look.tint : colors.onDark }, lyricsFont(look)]}>
            {words}
          </Text>
          {look ? (
            // White over the tint, so the line brightens rather than switching colour.
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, lit]}>
              <Text variant="displaySm" style={[{ color: '#ffffff' }, lyricsFont(look)]}>
                {words}
              </Text>
            </Animated.View>
          ) : null}
        </Animated.View>
      </PressableScale>
    </View>
  );
});
