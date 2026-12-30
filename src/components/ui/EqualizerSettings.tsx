/** Studio row and sheet for the equalizer. Renders nothing where there is none. */

import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { PressableScale } from '@/components/ui/PressableScale';
import { SettingRow } from '@/components/ui/SettingRow';
import { Sheet } from '@/components/ui/Sheet';
import { Slider } from '@/components/ui/Slider';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { levelsFor, PRESETS } from '@/lib/equalizerPresets';
import { equalizerBands, useEqualizerStore } from '@/store/equalizerStore';

const hzLabel = (hz: number) => (hz < 1000 ? `${hz} Hz` : `${Number((hz / 1000).toFixed(1))} kHz`);
const dbLabel = (level: number) => `${level > 0 ? '+' : ''}${Number((level / 100).toFixed(1))} dB`;

export function EqualizerSettings() {
  const [open, setOpen] = useState(false);
  const { enabled, preset, custom, setEnabled, setPreset, setBand } = useEqualizerStore();
  if (!equalizerBands) return null;

  const bands = equalizerBands;
  const levels = levelsFor(preset, custom, bands);
  const chips = custom.length ? [...PRESETS, { id: 'custom' as const, label: 'Custom' }] : PRESETS;
  const current = chips.find((c) => c.id === preset)?.label ?? 'Custom';

  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Equalizer"
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Text variant="titleSm">Equalizer</Text>
          <Text variant="bodySm" color="body">
            {enabled ? current : 'Off'}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.muted} />
      </PressableScale>

      <Sheet visible={open} onClose={() => setOpen(false)}>
        <ScrollView
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.sm }}>
          <SettingRow label="Equalizer" value={enabled} onValueChange={setEnabled} />
          <View style={{ gap: spacing.sm, opacity: enabled ? 1 : 0.4 }} pointerEvents={enabled ? 'auto' : 'none'}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {chips.map((c) => (
                <Chip key={c.id} label={c.label} active={preset === c.id} onPress={() => setPreset(c.id)} />
              ))}
            </View>
            {bands.frequencies.map((hz, band) => (
              <View key={hz} style={{ paddingVertical: spacing.xxs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="caption" color="muted">
                    {hzLabel(hz)}
                  </Text>
                  <Text variant="caption" color="body">
                    {dbLabel(levels[band])}
                  </Text>
                </View>
                <View style={{ paddingHorizontal: spacing.xs, paddingVertical: spacing.xs }}>
                  <Slider
                    value={levels[band] - bands.min}
                    max={bands.max - bands.min}
                    onChange={(v) => setBand(band, bands.min + v)}
                  />
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </Sheet>
    </>
  );
}
