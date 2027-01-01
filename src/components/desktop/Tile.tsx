/** Tile — a cover with its name, for shelves. It lights up, the cover lifts, and Play rises out of it. */

import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { PlayFab } from '@/components/desktop/PlayFab';
import { AT_ONCE, onRightClick, touch, useHover } from '@/components/desktop/useHover';
import { usePlayFrom } from '@/components/desktop/usePlayFrom';
import { Artwork } from '@/components/ui/Artwork';
import { usePressScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import type { Song } from '@/types';

const PAD = spacing.sm;

export interface TileProps {
  /** Names the list, so its button knows when it is playing. */
  id: string;
  title: string;
  subtitle?: string;
  image: string;
  width: number;
  round?: boolean;
  /** Opens its page; a tile without one plays instead. */
  onOpen?: () => void;
  onMenu?: () => void;
  songs?: () => Song[] | Promise<Song[]>;
}

const NONE = () => [];

export function Tile({ id, title, subtitle, image, width, round, onOpen, onMenu, songs }: TileProps) {
  const { hover, over, handlers } = useHover();
  const press = usePressScale({ scale: 0.97, dim: 0.95 });
  const reduced = useReducedMotion();
  const { playing, loading, toggle } = usePlayFrom(id, songs ?? NONE);

  const light = useAnimatedStyle(() => ({ opacity: hover.get() }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : 1 + hover.get() * 0.025 }] }));
  const size = width - PAD * 2;

  return (
    <Animated.View {...handlers} {...(onMenu ? onRightClick(onMenu) : null)} style={[{ width }, press.animatedStyle]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.md, backgroundColor: colors.accentFaint }, light]} />
      <Pressable
        accessibilityRole={onOpen ? 'link' : 'button'}
        accessibilityLabel={onOpen ? title : `Play ${title}`}
        onPress={onOpen ?? (() => void toggle())}
        onLongPress={touch ? onMenu : undefined}
        {...AT_ONCE}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={{ padding: PAD, gap: spacing.xs }}>
        <Animated.View style={lift}>
          <Artwork exact={false} uri={image} size={size} radius={round ? size / 2 : rounded.sm + 2} />
        </Animated.View>
        <View style={{ gap: 2 }}>
          <Text variant="titleSm" numberOfLines={1} style={{ textAlign: round ? 'center' : 'left' }}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" color="body" numberOfLines={2} style={{ textAlign: round ? 'center' : 'left' }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {songs ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', right: PAD + 6, top: PAD + size - 52 }}>
          <PlayFab label={title} shown={over} playing={playing} loading={loading} onPress={() => void toggle()} />
        </View>
      ) : null}
    </Animated.View>
  );
}
