/** Studio controls for the audio quality of playback and of downloads. */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { View } from 'react-native';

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
          <SegmentedControl
            options={(Object.keys(LABELS) as Quality[]).map((id) => ({ id, label: LABELS[id] }))}
            value={settings[key]}
            onChange={(quality) => setQuality(key, quality)}
          />
        </View>
      ))}
      <Text variant="bodySm" color="body">
        Higher quality uses more data and space. YouTube Music songs are the same on Normal and High. Songs already
        loaded or downloaded keep their quality.
      </Text>
    </View>
  );
}
