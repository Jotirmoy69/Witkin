/** A cover with two lines under it, for albums and artists in a shelf. */

import { PixelRatio, View } from 'react-native';

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';

/** The cover at the size it is drawn: the full 544px is several times the work for the same picture. */
export function coverFor(url: string, size: number) {
  const px = Math.min(544, PixelRatio.getPixelSizeForLayoutSize(size));
  return url.replace('=w544-h544', `=w${px}-h${px}`);
}

export interface MediaCardProps {
  title: string;
  subtitle?: string;
  image: string;
  /** Round, for artists. */
  round?: boolean;
  size?: number;
  onPress: () => void;
}

export function MediaCard({ title, subtitle, image, round, size = 128, onPress }: MediaCardProps) {
  const align = round ? 'center' : 'left';
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ width: size, gap: 2 }}>
      <Artwork uri={image} size={size} radius={round ? size / 2 : undefined} />
      <Text variant="titleSm" color="ink" numberOfLines={1} style={{ marginTop: spacing.xs, textAlign: align }}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="caption" color="muted" numberOfLines={1} style={{ textAlign: align }}>
          {subtitle}
        </Text>
      ) : null}
    </PressableScale>
  );
}

/** Takes the room of a card until it is there. Still, as a page can hold dozens of them. */
export function MediaCardPlaceholder({ size = 128, round, subtitle }: { size?: number; round?: boolean; subtitle?: boolean }) {
  return (
    <View style={{ width: size, gap: 2 }}>
      <View
        style={{ width: size, height: size, borderRadius: size * (round ? 0.5 : 0.26), backgroundColor: colors.surfaceStrong, opacity: 0.5 }}
      />
      <Text variant="titleSm" style={{ marginTop: spacing.xs }}>
        {' '}
      </Text>
      {subtitle ? <Text variant="caption"> </Text> : null}
    </View>
  );
}
