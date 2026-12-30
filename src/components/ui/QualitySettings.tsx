/** Studio controls for the audio quality of playback and of downloads. */

import { View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';
import type { Quality } from '@/sources/types';
import { useStudioStore } from '@/store/studioStore';

const LABELS: Record<Quality, string> = { low: 'Low', medium: 'Normal', high: 'High' };
const ROWS = [
  { key: 'streamQuality', title: 'Streaming' },
  { key: 'downloadQuality', title: 'Downloads' },
] as const;

export function QualitySettings() {
  const settings = useStudioStore((s) => s.settings);
  const setQuality = useStudioStore((s) => s.setQuality);

  return (
    <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
      {ROWS.map(({ key, title }) => (
        <View key={key} style={{ gap: spacing.xs }}>
          <Text variant="captionUpper" color="muted">
            {title}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {(Object.keys(LABELS) as Quality[]).map((quality) => (
              <Chip
                key={quality}
                label={LABELS[quality]}
                active={settings[key] === quality}
                onPress={() => setQuality(key, quality)}
              />
            ))}
          </View>
        </View>
      ))}
      <Text variant="bodySm" color="body">
        Higher quality uses more data and space. YouTube Music songs are the same on Normal and High. Songs already
        loaded or downloaded keep their quality.
      </Text>
    </View>
  );
}
