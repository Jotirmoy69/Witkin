/**
 * Chip — pill used for trending/search suggestions, genre filters, settings.
 */

import { Pressable, type PressableProps } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, rounded } from '@/design/tokens';

export interface ChipProps extends Omit<PressableProps, 'children'> {
  label: string;
  active?: boolean;
  icon?: React.ReactNode;
}

export function Chip({ label, active, icon, style, ...rest }: ChipProps) {
  return (
    <Pressable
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
          opacity: state.pressed ? 0.8 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {icon}
      <Text variant="bodySm" color={active ? 'onPrimary' : 'bodyStrong'}>
        {label}
      </Text>
    </Pressable>
  );
}

export default Chip;
