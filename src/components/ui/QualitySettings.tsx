/** Studio controls for the audio quality of playback and of downloads. */

import { Download, Radio } from 'lucide-react-native';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Group, Row } from '@/components/ui/SettingsGroup';
import type { Quality } from '@/sources/types';
import { useStudioStore } from '@/store/studioStore';

const LABELS: Record<Quality, string> = { low: 'Low', medium: 'Normal', high: 'High' };
const OPTIONS = (Object.keys(LABELS) as Quality[]).map((id) => ({ id, label: LABELS[id] }));
const ROWS = [
  { key: 'streamQuality', title: 'Streaming', icon: Radio },
  { key: 'downloadQuality', title: 'Downloads', icon: Download },
] as const;

export function QualitySettings() {
  const streamQuality = useStudioStore((s) => s.settings.streamQuality);
  const downloadQuality = useStudioStore((s) => s.settings.downloadQuality);
  const setQuality = useStudioStore((s) => s.setQuality);

  const chosen = { streamQuality, downloadQuality };

  return (
    <Group
      title="Audio quality"
      footer="Higher quality uses more data and space. YouTube Music songs are the same on Normal and High. Songs already loaded or downloaded keep their quality.">
      {ROWS.map(({ key, title, icon }) => (
        <Row key={key} icon={icon} label={title}>
          <SegmentedControl
            options={OPTIONS}
            value={chosen[key]}
            onChange={(quality) => setQuality(key, quality)}
          />
        </Row>
      ))}
    </Group>
  );
}
