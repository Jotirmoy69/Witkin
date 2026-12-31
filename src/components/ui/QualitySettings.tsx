/** Studio controls for the audio quality of playback and of downloads. */

import { Download, Radio } from 'lucide-react-native';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Group, Row } from '@/components/ui/SettingsGroup';
import type { Quality } from '@/sources/types';
import { useStudioStore } from '@/store/studioStore';

const LABELS: Record<Quality, string> = { low: 'Low', medium: 'Normal', high: 'High' };
const ROWS = [
  { key: 'streamQuality', title: 'Streaming', icon: Radio },
  { key: 'downloadQuality', title: 'Downloads', icon: Download },
] as const;

export function QualitySettings() {
  const settings = useStudioStore((s) => s.settings);
  const setQuality = useStudioStore((s) => s.setQuality);

  return (
    <Group
      title="Audio quality"
      footer="Higher quality uses more data and space. YouTube Music songs are the same on Normal and High. Songs already loaded or downloaded keep their quality.">
      {ROWS.map(({ key, title, icon }) => (
        <Row key={key} icon={icon} label={title}>
          <SegmentedControl
            options={(Object.keys(LABELS) as Quality[]).map((id) => ({ id, label: LABELS[id] }))}
            value={settings[key]}
            onChange={(quality) => setQuality(key, quality)}
          />
        </Row>
      ))}
    </Group>
  );
}
