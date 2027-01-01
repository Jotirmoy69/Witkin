/** QuickTile — a wide, short tile at the top of Home for what you go back to most. */

import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { EqualizerBars } from '@/components/desktop/EqualizerBars';
import { PlayFab } from '@/components/desktop/PlayFab';
import { AT_ONCE, useHover } from '@/components/desktop/useHover';
import { usePlayFrom } from '@/components/desktop/usePlayFrom';
import { usePressScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import type { Song } from '@/types';

export const QUICK_HEIGHT = 60;

export function QuickTile({ id, title, art, songs, onOpen }: { id: string; title: string; art: React.ReactNode; songs: () => Song[]; onOpen?: () => void }) {
  const { hover, over, handlers } = useHover();
  const press = usePressScale({ scale: 0.97, dim: 0.95 });
  const { active, playing, loading, toggle } = usePlayFrom(id, songs);
  const light = useAnimatedStyle(() => ({ opacity: hover.get() }));

  return (
    <Animated.View {...handlers} style={[{ flex: 1, height: QUICK_HEIGHT, borderRadius: rounded.sm + 4, overflow: 'hidden', backgroundColor: colors.surfaceCard, ...shadows.card }, press.animatedStyle]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.accentFaint }, light]} />
      <Pressable
        accessibilityRole={onOpen ? 'link' : 'button'}
        accessibilityLabel={onOpen ? title : `Play ${title}`}
        onPress={onOpen ?? (() => void toggle())}
        {...AT_ONCE}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 56 }}>
        {art}
        <Text variant="titleSm" numberOfLines={2} style={{ flex: 1 }}>
          {title}
        </Text>
      </Pressable>
      <View pointerEvents="box-none" style={{ position: 'absolute', right: spacing.sm, top: 0, bottom: 0, justifyContent: 'center' }}>
        {active && !over ? <EqualizerBars playing={playing} size={16} /> : <PlayFab label={title} size={38} shown={over} playing={playing} loading={loading} onPress={() => void toggle()} />}
      </View>
    </Animated.View>
  );
}
