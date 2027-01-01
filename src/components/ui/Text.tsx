/**
 * Text — typography primitive. Renders the loaded Inter family via design tokens
 * (NativeWind can't see `Inter_400Regular`), with a small variant + colour API.
 * Universal: works on iOS, Android, and web (react-native-web).
 */

import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useOnDark } from '@/components/ui/onDark';
import { colors, typography, type ColorToken, type TypographyToken } from '@/design/tokens';

const androidTextStyle = Platform.OS === 'android' ? { includeFontPadding: false as const } : null;

/** The text colours that would vanish on a dark surface, and what replaces them. */
const DARK_SWAP: Partial<Record<ColorToken, ColorToken>> = {
  ink: 'onDark',
  body: 'onDarkSoft',
  bodyStrong: 'onDark',
  muted: 'onDarkSoft',
};

export interface TextProps extends RNTextProps {
  variant?: TypographyToken;
  color?: ColorToken;
}

export function Text({ variant = 'bodyMd', color = 'ink', style, ...rest }: TextProps) {
  const onDark = useOnDark();
  const shade = (onDark && DARK_SWAP[color]) || color;
  const { ellipsizeMode: userEllipsizeMode, ...textProps } = rest;
  const ellipsizeMode = textProps.numberOfLines != null ? userEllipsizeMode ?? 'tail' : userEllipsizeMode;

  return (
    <RNText
      style={[typography[variant], { color: colors[shade] }, androidTextStyle, style]}
      // Follows the system text size, held back where big type would break a row.
      maxFontSizeMultiplier={variant.startsWith('display') ? 1.2 : 1.4}
      {...textProps}
      ellipsizeMode={ellipsizeMode}
    />
  );
}

export default Text;
