/** One line of the library. Pointing at it offers Play on the cover. */

import { Pause, Pin, Play } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { EqualizerBars } from '@/components/desktop/EqualizerBars';
import { AT_ONCE, useHover } from '@/components/desktop/useHover';
import { usePlayFrom } from '@/components/desktop/usePlayFrom';
import { usePressScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import type { Song } from '@/types';

export interface LibraryRowProps {
  id: string;
  title: string;
  note: string;
  art: React.ReactNode;
  collapsed: boolean;
  /** Its page is the one on show. */
  here: boolean;
  pinned?: boolean;
  onOpen: () => void;
  /** Leave out for something that only opens. */
  songs?: () => Song[];
}

const NONE = () => [];

export function LibraryRow({ id, title, note, art, collapsed, here, pinned, onOpen, songs }: LibraryRowProps) {
  const { hover, over, handlers } = useHover();
  const press = usePressScale({ scale: 0.98, dim: 0.9 });
  const { active, playing, toggle } = usePlayFrom(id, songs ?? NONE);

  const light = useAnimatedStyle(() => ({ opacity: here ? 1 : hover.get() * 0.7 }));
  const veil = useAnimatedStyle(() => ({ opacity: hover.get(), transform: [{ scale: 0.8 + hover.get() * 0.2 }] }));
  const Icon = playing ? Pause : Play;

  return (
    <Animated.View {...handlers} style={press.animatedStyle}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.sm + 2, backgroundColor: colors.accentFaint }, light]} />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={title}
        accessibilityState={{ selected: here }}
        onPress={onOpen}
        {...AT_ONCE}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={{ height: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: collapsed ? 4 : spacing.xs }}>
        {art}
        {collapsed ? null : (
          <>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text variant="titleSm" numberOfLines={1}>
                {title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
                {pinned ? <Pin size={11} color={colors.ink} fill={colors.ink} /> : null}
                <Text variant="caption" color="body" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {note}
                </Text>
              </View>
            </View>
            {active ? <EqualizerBars playing={playing} /> : null}
          </>
        )}
      </Pressable>
      {songs && !collapsed ? (
        <Animated.View pointerEvents={over ? 'auto' : 'none'} style={[{ position: 'absolute', left: spacing.xs, top: 8 }, veil]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${title}`}
            onPress={() => void toggle()}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: rounded.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scrim, opacity: pressed ? 0.6 : 1 })}>
            <Icon size={20} color={colors.knobOff} fill={colors.knobOff} />
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
