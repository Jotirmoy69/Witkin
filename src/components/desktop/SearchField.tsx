/** The rounded box words are typed in, with the ring that settles on it. */

import { Search, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { useHover } from '@/components/desktop/useHover';
import { Text } from '@/components/ui/Text';
import { springs } from '@/design/motion';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import type { useSearchBox } from '@/hooks/useSearchBox';

export const FIELD_HEIGHT = 42;

export function SearchField({ box, onKeyPress }: { box: ReturnType<typeof useSearchBox>; onKeyPress?: TextInputProps['onKeyPress'] }) {
  const { field, focused, clear } = box;
  const { over, handlers } = useHover();

  // The ring settles in, like light on glass, rather than switching on.
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.set(withSpring(focused ? 1 : 0, springs.smooth));
  }, [focused, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.get(), transform: [{ scaleX: 1.02 - ring.get() * 0.02 }] }));

  return (
    <View
      {...handlers}
      style={{ height: FIELD_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: 14, paddingRight: spacing.xxs, borderRadius: rounded.pill, backgroundColor: over || focused ? colors.surfaceStrong : colors.surfaceCard }}>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.pill, borderWidth: 2, borderColor: colors.ink }, ringStyle]}
      />
      <Search size={18} color={focused ? colors.ink : colors.body} />
      <TextInput
        {...field}
        onKeyPress={onKeyPress}
        returnKeyType="search"
        placeholderTextColor={colors.muted}
        style={[
          { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, color: colors.ink, fontFamily: fonts.interRegular, fontSize: 15, letterSpacing: -0.23 },
          (isDesktop ? { outlineStyle: 'none' } : null) as object | null,
        ]}
      />
      {field.value ? (
        <BarButton label="Clear search" tip="below" onPress={clear}>
          <X size={17} color={colors.body} />
        </BarButton>
      ) : isDesktop && !focused ? (
        <Text variant="caption" color="muted" numberOfLines={1} style={{ paddingRight: spacing.sm }}>
          Ctrl K
        </Text>
      ) : null}
    </View>
  );
}
