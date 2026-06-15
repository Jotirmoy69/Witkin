/**
 * Card — an artwork tile used in shelves for albums, playlists, songs, and
 * artists (shadcn-music "album-artwork"). A floating play button appears on
 * hover (web) / press-in, mirroring Spotify's grid cards.
 */

import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Play } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { Text } from '@/components/ui/Text';
import { colors, rounded, sizes } from '@/design/tokens';

export interface CardProps {
  title: string;
  subtitle?: string;
  imageUri?: string;
  width?: number;
  shape?: 'square' | 'circle';
  onPress?: () => void;
  onPlay?: () => void;
}

export function Card({ title, subtitle, imageUri, width = sizes.shelfCard, shape = 'square', onPress, onPlay }: CardProps) {
  const [hovered, setHovered] = useState(false);
  const radius = shape === 'circle' ? width / 2 : rounded.md;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={(state) => ({ width, opacity: state.pressed ? 0.9 : 1 })}>
      <View>
        <Artwork uri={imageUri} size={width} radius={radius} />
        {onPlay ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Play ${title}`}
            onPress={onPlay}
            style={{
              position: 'absolute',
              right: 8,
              bottom: 8,
              width: 44,
              height: 44,
              borderRadius: rounded.full,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: hovered ? 1 : 0,
              transform: [{ translateY: hovered ? 0 : 8 }],
              shadowColor: '#000',
              shadowOpacity: 0.4,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 8,
            }}>
            <Play size={20} color={colors.ink} fill={colors.ink} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="titleSm" numberOfLines={1} style={{ marginTop: 10 }}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodySm" color="body" numberOfLines={2} style={{ marginTop: 2 }}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

export default Card;
