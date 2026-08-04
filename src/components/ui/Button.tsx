/**
 * Button + IconButton — the app's pressable primitives. Pressable works on all
 * platforms; NativeWind handles hover/active states on web.
 */

import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes } from '@/design/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline';

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: Variant;
  icon?: React.ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_BG: Record<Variant, string> = {
  primary: colors.primaryActive,
  secondary: colors.surfaceStrong,
  ghost: 'transparent',
  outline: 'transparent',
};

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
  return (
    <Pressable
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
          backgroundColor: VARIANT_BG[variant],
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.hairlineStrong,
          opacity: disabled ? 0.45 : state.pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' ? colors.onPrimary : colors.ink} />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <Text variant="button" color={variant === 'primary' ? 'onPrimary' : 'ink'}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={(state) => [
        {
          width: size,
          height: size,
          borderRadius: rounded.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? colors.accentFaint : 'transparent',
          opacity: state.pressed ? 0.7 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {children}
    </Pressable>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      style={(state) => [
        {
          width: size,
          height: size,
          borderRadius: rounded.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceStrong,
          ...shadows.card,
          opacity: state.pressed ? 0.82 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {children}
    </Pressable>
  );
}

export default Button;
