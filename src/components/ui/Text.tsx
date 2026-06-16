/**
 * Text — typography primitive. Renders the loaded Inter family via design tokens
 * (NativeWind can't see `Inter_400Regular`), with a small variant + colour API.
 * Universal: works on iOS, Android, and web (react-native-web).
 */

import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors, typography, type ColorToken, type TypographyToken } from '@/design/tokens';

export interface TextProps extends RNTextProps {
  variant?: TypographyToken;
  color?: ColorToken;
}

export function Text({ variant = 'bodyMd', color = 'ink', style, ...rest }: TextProps) {
  const { ellipsizeMode: userEllipsizeMode, ...textProps } = rest;
  const ellipsizeMode = textProps.numberOfLines != null ? userEllipsizeMode ?? 'tail' : userEllipsizeMode;

  return <RNText style={[typography[variant], { color: colors[color] }, style]} {...textProps} ellipsizeMode={ellipsizeMode} />;
}

export default Text;
