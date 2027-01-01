/**
 * SegmentedControl — a few exclusive choices with one pill that slides between
 * them, so the eye can follow the change.
 */

import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { springs } from '@/design/motion';
import { colors, rounded } from '@/design/tokens';
import { haptics } from '@/lib/haptics';

const PAD = 3;

export interface SegmentedControlProps<T extends string | number> {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

export function SegmentedControl<T extends string | number>({ options, value, onChange }: SegmentedControlProps<T>) {
  const index = Math.max(0, options.findIndex((o) => o.id === value));

  // Counted in segments and moved by its own width, so nothing waits for the control to be measured.
  const at = useSharedValue(index);
  useEffect(() => {
    at.value = withSpring(index, springs.smooth);
  }, [index, at]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: `${Math.round(at.value * 1000) / 10}%` }] }));

  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', padding: PAD, borderRadius: rounded.pill, backgroundColor: colors.track }}>
      <View style={{ position: 'absolute', top: PAD, bottom: PAD, left: PAD, right: PAD, pointerEvents: 'none' }}>
        <Animated.View
          style={[
            { width: `${100 / options.length}%`, height: '100%', borderRadius: rounded.pill, backgroundColor: colors.ink, boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.18)' },
            pill,
          ]}
        />
      </View>
      {options.map((o) => (
        <Pressable
          key={o.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.id === value }}
          onPress={() => {
            if (o.id === value) return;
            haptics.selection();
            onChange(o.id);
          }}
          style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, opacity: pressed ? 0.55 : 1 })}>
          <Text variant="bodySm" color={o.id === value ? 'onPrimary' : 'bodyStrong'} numberOfLines={1}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export default SegmentedControl;
