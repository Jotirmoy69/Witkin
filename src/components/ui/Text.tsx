/**
 * Text — typography primitive. Renders the loaded Inter family via design tokens
 * (NativeWind can't see `Inter_400Regular`), with a small variant + colour API.
 * Universal: works on iOS, Android, and web (react-native-web).
 */

import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors, typography, type ColorToken, type TypographyToken } from '@/design/tokens';

const androidTextStyle = Platform.OS === 'android' ? { includeFontPadding: false as const } : null;

export interface TextProps extends RNTextProps {
  variant?: TypographyToken;
  color?: ColorToken;
}

export function Text({ variant = 'bodyMd', color = 'ink', style, ...rest }: TextProps) {
  const { ellipsizeMode: userEllipsizeMode, ...textProps } = rest;
  const ellipsizeMode = textProps.numberOfLines != null ? userEllipsizeMode ?? 'tail' : userEllipsizeMode;

  return (
    <RNText
      style={[typography[variant], { color: colors[color] }, androidTextStyle, style]}
      {...textProps}
      ellipsizeMode={ellipsizeMode}
    />
  );
}

export default Text;
