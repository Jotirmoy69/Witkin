/**
 * Card — an artwork tile used in shelves and grids for albums, playlists, songs
 * and artists. Witkin design: a soft light card holding a vinyl disk with the
 * title/subtitle beneath. A dark play button floats in on hover (web) / press-in.
 */

import { useState } from 'react';
import { View } from 'react-native';
import { Play } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';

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
  const pad = spacing.sm;
  const diskSize = width - pad * 2;

  // The card and the play control are SIBLINGS, never nested — a <button> inside
  // a <button> is invalid HTML and breaks web hydration. Hover is tracked on the
  // wrapper so moving onto the (overlaid) play button keeps it visible.
  return (
    <View
      style={{ width }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={{
          padding: pad,
          borderRadius: rounded.feature,
          backgroundColor: colors.surfaceCard,
          borderWidth: 0.5,
          borderColor: colors.hairlineStrong,
          ...shadows.card,
        }}>
        <View style={{ alignItems: 'center' }}>
          <Artwork uri={imageUri} size={diskSize} />
        </View>
        <Text variant="titleSm" color="ink" numberOfLines={1} style={{ marginTop: 10 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="body" numberOfLines={1} style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </PressableScale>

      {onPlay ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Play ${title}`}
          onPress={onPlay}
          style={{
            position: 'absolute',
            right: pad + 6,
            top: pad + diskSize - 44 - 6,
            width: 44,
            height: 44,
            borderRadius: rounded.full,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: hovered ? 1 : 0,
            transform: [{ translateY: hovered ? 0 : 8 }],
            boxShadow: '0px 6px 14px rgba(0, 0, 0, 0.28)',
            elevation: 8,
          }}>
          <Play size={20} color={colors.onPrimary} fill={colors.onPrimary} />
        </PressableScale>
      ) : null}
    </View>
  );
}

export default Card;
