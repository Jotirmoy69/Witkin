/**
 * SettingRow — a labelled row with a trailing Switch. Used across Studio.
 */

import { Switch, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';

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
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.surfaceStrong, true: colors.accent }}
        thumbColor={colors.ink}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default SettingRow;
