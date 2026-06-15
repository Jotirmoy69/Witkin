/**
 * tokens.ts — the single source of truth for the Witkin design system.
 *
 * Design language: modern, minimal, premium. Deep charcoal canvas, crisp white
 * ink, violet-to-pink gradient accents, glass-elevated surfaces.
 *
 * RULE: no raw hex, font name, spacing number, or radius literal lives anywhere
 * else in the app. Every StyleSheet references the objects exported here.
 */

import type { TextStyle, ViewStyle } from 'react-native';

/* -------------------------------------------------------------------------- */
/* Colours                                                                    */
/* -------------------------------------------------------------------------- */

export const colors = {
  // Brand / action
  primary: '#ffffff',
  primaryActive: '#e4e4e7',

  // Accent (monochrome for shadcn)
  accent: '#ffffff',
  accentSoft: '#e4e4e7',
  accentFaint: 'rgba(255, 255, 255, 0.12)',

  // Text / ink
  ink: '#ffffff',
  body: '#a1a1aa',
  bodyStrong: '#d4d4d8',
  muted: '#71717a',
  mutedSoft: '#52525b',

  // Hairlines
  hairline: 'rgba(255, 255, 255, 0.07)',
  hairlineSoft: 'rgba(255, 255, 255, 0.03)',
  hairlineStrong: 'rgba(255, 255, 255, 0.12)',

  // Surfaces (zinc-based)
  canvas: '#000000',
  canvasSoft: '#09090b',
  canvasDeep: '#000000',
  surfaceCard: '#09090b',
  surfaceStrong: '#18181b',
  surfaceDark: '#000000',
  surfaceDarkElevated: '#27272a',
  surfaceGlass: 'rgba(0, 0, 0, 0.80)',

  // On-colour text
  onPrimary: '#000000',
  onDark: '#ffffff',
  onDarkSoft: '#a1a1aa',

  // Gradient accent stops (monochrome replacements)
  gradientViolet: '#ffffff',
  gradientPink: '#e4e4e7',
  gradientBlue: '#d4d4d8',
  gradientMint: '#a1a1aa',
  gradientPeach: '#71717a',
  gradientLavender: '#52525b',
  gradientSky: '#3f3f46',
  gradientRose: '#27272a',

  // Semantic
  semanticError: '#ef4444',
  semanticSuccess: '#22c55e',

  // Scrim
  scrim: 'rgba(0, 0, 0, 0.72)',
} as const;

export type ColorToken = keyof typeof colors;
export type GradientToken =
  | 'gradientViolet'
  | 'gradientPink'
  | 'gradientBlue'
  | 'gradientMint'
  | 'gradientPeach'
  | 'gradientLavender'
  | 'gradientSky'
  | 'gradientRose';

/* -------------------------------------------------------------------------- */
/* Font families                                                              */
/* -------------------------------------------------------------------------- */

export const fonts = {
  display: 'Inter_600SemiBold',
  interRegular: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemiBold: 'Inter_600SemiBold',
} as const;

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

export const typography = {
  displayLg: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.68,
  },
  displayMd: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.56,
  },
  displaySm: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.22,
  },
  titleMd: {
    fontFamily: fonts.interMedium,
    fontSize: 17,
    lineHeight: 24,
  },
  titleSm: {
    fontFamily: fonts.interMedium,
    fontSize: 15,
    lineHeight: 21,
  },
  bodyMd: {
    fontFamily: fonts.interRegular,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0.1,
  },
  bodySm: {
    fontFamily: fonts.interRegular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.08,
  },
  caption: {
    fontFamily: fonts.interRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  captionUpper: {
    fontFamily: fonts.interSemiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  button: {
    fontFamily: fonts.interMedium,
    fontSize: 14,
    lineHeight: 14,
  },
  navLink: {
    fontFamily: fonts.interMedium,
    fontSize: 13,
    lineHeight: 18,
  },
} as const satisfies Record<string, TextStyle>;

export type TypographyToken = keyof typeof typography;

/* -------------------------------------------------------------------------- */
/* Spacing                                                                    */
/* -------------------------------------------------------------------------- */

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  base: 16,
  md: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
  section: 64,
} as const;

export type SpacingToken = keyof typeof spacing;

/* -------------------------------------------------------------------------- */
/* Border radius                                                              */
/* -------------------------------------------------------------------------- */

export const rounded = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 9999,
  full: 9999,
} as const;

export type RoundedToken = keyof typeof rounded;

/* -------------------------------------------------------------------------- */
/* Elevation                                                                  */
/* -------------------------------------------------------------------------- */

export const shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 8,
  },
  float: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 32,
    elevation: 12,
  },
} as const satisfies Record<string, ViewStyle>;

/* -------------------------------------------------------------------------- */
/* Component primitives                                                       */
/* -------------------------------------------------------------------------- */

export const sizes = {
  buttonHeight: 44,
  tapTarget: 44,
  iconButton: 40,
  miniThumb: 48,
  songRowHeight: 68,
  songRowThumb: 48,
  playButton: 64,
  trackThumb: 12,
  trackHeight: 3,
  // shadcn-music layout metrics
  navRailWidth: 256,
  shelfCard: 160,
  shelfCardWide: 180,
  artistAvatar: 56,
  contextMenuWidth: 232,
  webMaxContent: 1100,
} as const;

/** Width (px) at/above which the app shows the desktop left nav rail. */
export const WIDE_BREAKPOINT = 900;

/* -------------------------------------------------------------------------- */
/* Layout helpers                                                             */
/* -------------------------------------------------------------------------- */

export const layout = {
  absoluteFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
} as const satisfies Record<string, ViewStyle>;

export const tokens = {
  colors,
  fonts,
  typography,
  spacing,
  rounded,
  shadows,
  sizes,
  layout,
} as const;

export default tokens;
