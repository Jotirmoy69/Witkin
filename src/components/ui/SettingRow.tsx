/**
 * SettingRow — a labelled row with a trailing Switch. Used across Studio.
 */

import { View } from 'react-native';

import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';

export interface SettingRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}

export function SettingRow({ label, description, value, onValueChange }: SettingRowProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.base, paddingVertical: spacing.sm }}>
      <View style={{ flex: 1 }}>
        <Text variant="titleSm">{label}</Text>
        {description ? (
          <Text variant="bodySm" color="body" style={{ marginTop: 1 }}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} label={label} />
    </View>
  );
}

export default SettingRow;
