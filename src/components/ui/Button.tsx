/**
 * Button + IconButton — the app's pressable primitives. Pressable works on all
 * platforms; NativeWind handles hover/active states on web.
 */

import { ActivityIndicator, View, type PressableProps } from 'react-native';

import { useOnDark } from '@/components/ui/onDark';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, type ColorToken, themed } from '@/design/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline';

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: Variant;
  icon?: React.ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_BG = themed((): Record<Variant, string> => ({
  primary: colors.primaryActive,
  secondary: colors.surfaceStrong,
  ghost: 'transparent',
  outline: 'transparent',
}));

/** On a dark surface the primary button is the light one. */
const DARK_BG = themed((): Record<Variant, string> => ({
  primary: colors.onDark,
  secondary: colors.surfaceDarkElevated,
  ghost: 'transparent',
  outline: 'transparent',
}));

export function Button({
  label,
  variant = 'primary',
  icon,
  loading,
  fullWidth,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const onDark = useOnDark();
  const primary = variant === 'primary';
  const ink: ColorToken = onDark ? (primary ? 'surfaceDark' : 'onDark') : primary ? 'onPrimary' : 'ink';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      style={(state) => [
        {
          height: sizes.buttonHeight,
          paddingHorizontal: 20,
          borderRadius: rounded.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: (onDark ? DARK_BG : VARIANT_BG)[variant],
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.hairlineStrong,
          opacity: disabled ? 0.45 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator size="small" color={colors[ink]} />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <Text variant="button" color={ink}>
            {label}
          </Text>
        </>
      )}
    </PressableScale>
  );
}

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  children: React.ReactNode;
  size?: number;
  active?: boolean;
  label: string;
}

export function IconButton({ children, size = sizes.iconButton, active, label, style, ...rest }: IconButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      scale={0.86}
      dim={0.7}
      style={(state) => [
        {
          width: size,
          height: size,
          borderRadius: rounded.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? colors.accentFaint : 'transparent',
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {children}
    </PressableScale>
  );
}

export interface HeaderActionButtonProps extends Omit<PressableProps, 'children'> {
  children: React.ReactNode;
  label: string;
  size?: number;
}

/**
 * HeaderActionButton — the round floating control used for top-right screen
 * actions (gear, trash, etc.). It matches the soft grey pills in the reference
 * UI instead of the generic transparent icon button.
 */
export function HeaderActionButton({ children, label, size = 46, style, ...rest }: HeaderActionButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      scale={0.9}
      style={(state) => [
        {
          width: size,
          height: size,
          borderRadius: rounded.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceStrong,
          ...shadows.card,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {children}
    </PressableScale>
  );
}

export default Button;
