/**
 * Chip — pill used for trending/search suggestions, genre filters, settings.
 */

import { type PressableProps } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded } from '@/design/tokens';

export interface ChipProps extends Omit<PressableProps, 'children'> {
  label: string;
  active?: boolean;
  icon?: React.ReactNode;
}

export function Chip({ label, active, icon, style, ...rest }: ChipProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={(state) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: rounded.pill,
          backgroundColor: active ? colors.ink : colors.surfaceCard,
          borderWidth: 1,
          borderColor: active ? colors.ink : colors.hairline,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {icon}
      <Text variant="bodySm" color={active ? 'onPrimary' : 'bodyStrong'}>
        {label}
      </Text>
    </PressableScale>
  );
}

export default Chip;
