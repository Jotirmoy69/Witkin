/**
 * SegmentedControl — a few exclusive choices with one pill that slides between
 * them, so the eye can follow the change.
 */

import { useEffect, useState } from 'react';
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
  const [width, setWidth] = useState(0);
  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;
  const index = Math.max(0, options.findIndex((o) => o.id === value));

  const x = useSharedValue(0);
  const placed = useSharedValue(false);
  useEffect(() => {
    if (!segment) return;
    // The first placement is not a change, so it does not slide.
    x.value = placed.value ? withSpring(index * segment, springs.smooth) : index * segment;
    placed.value = true;
  }, [index, segment, x, placed]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', padding: PAD, borderRadius: rounded.pill, backgroundColor: 'rgba(0, 0, 0, 0.07)' }}>
      {segment ? (
        <Animated.View
          style={[
            { position: 'absolute', top: PAD, bottom: PAD, left: PAD, width: segment, borderRadius: rounded.pill, backgroundColor: colors.ink, boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.18)' },
            pill,
          ]}
        />
      ) : null}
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
