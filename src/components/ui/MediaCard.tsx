/** A cover with two lines under it, for albums and artists in a shelf. */

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';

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
