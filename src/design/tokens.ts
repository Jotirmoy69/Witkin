/**
 * tokens.ts — the single source of truth for the Witkin design system.
 *
 * Design language (Witkin / Figma): light, minimal, editorial. Off-white canvas,
 * near-black ink, soft light cards, and dark "vinyl" accents (the record disks,
 * the floating bottom bar, the mini-player, and the context menu are charcoal on
 * a bright page). Typeface is San Francisco.
 *
 * RULE: no raw hex, font name, spacing number, or radius literal lives anywhere
 * else in the app. Every StyleSheet references the objects exported here.
 *
 * NOTE: every token KEY below is load-bearing — components across the app import
 * these names. The reskin changes VALUES (and meanings), never the keys.
 */

import type { TextStyle, ViewStyle } from 'react-native';

/* -------------------------------------------------------------------------- */
/* Colours                                                                    */
/* -------------------------------------------------------------------------- */

const light = {
  // Brand / action. On a light page the "primary" surface is the dark charcoal
  // used for the play button, active pills, and the bottom bar.
  primary: '#131313',
  primaryActive: '#000000',

  // Accent — the dark ink. Active states, play button, primary CTA all read as
  // charcoal-on-cream (the monochrome inverse of the old dark theme).
  accent: '#131313',
  accentSoft: '#3a3a3a',
  accentFaint: 'rgba(19, 19, 19, 0.08)',

  // Text / ink (dark on light)
  ink: '#0a0a0a',
  body: '#515151',
  bodyStrong: '#1f1f1f',
  muted: '#8a8a8a',
  mutedSoft: '#a8a8a8',

  // Hairlines (dark, low-alpha — Figma card strokes)
  hairline: 'rgba(0, 0, 0, 0.10)',
  hairlineSoft: 'rgba(0, 0, 0, 0.05)',
  hairlineStrong: 'rgba(0, 0, 0, 0.21)',

  // Surfaces — the Figma page is a warm light grey; cards/rows sit a touch
  // lighter (cream) on top of it, lifted by a hairline + soft shadow.
  canvas: '#eae7e2', // page background (warm greige)
  canvasSoft: '#eae7e2',
  canvasDeep: '#131313', // dark surface: bottom bar, mini-player, context menu, vinyl body
  surfaceCard: '#f5f3f1', // light cards + song rows
  surfaceStrong: '#ebe7e3', // vinyl label / pressed light state
  surfaceDark: '#131313',
  surfaceDarkElevated: '#1f1f1f',
  surfaceGlass: 'rgba(255, 255, 255, 0.82)',

  // On-colour text
  onPrimary: '#ffffff', // text/icon on the dark primary (play button, dark pills)
  onDark: '#f5f3f1', // text on dark surfaces (bottom bar, menu)
  onDarkSoft: '#9a9a9a',

  // Vinyl-specific
  vinylBody: '#131313',
  vinylLabel: '#eeeae7',
  vinylGroove: 'rgba(255, 255, 255, 0.06)',
  miniStroke: '#717171',

  // Gradient accent stops (kept for player orb + featured card only)
  gradientViolet: '#7c3aed',
  gradientPink: '#db2777',
  gradientBlue: '#2563eb',
  gradientMint: '#059669',
  gradientPeach: '#ea580c',
  gradientLavender: '#8b5cf6',
  gradientSky: '#0284c7',
  gradientRose: '#e11d48',

  // Semantic
  semanticError: '#ef4444',
  semanticSuccess: '#22c55e',

  // Scrim
  scrim: 'rgba(0, 0, 0, 0.45)',

  // Controls that sit on the page itself
  miniSurface: '#fef3ec', // mini-player
  bubble: 'rgba(255, 255, 255, 0.94)', // round play button over artwork
  track: 'rgba(0, 0, 0, 0.07)', // segmented control
  switchOff: 'rgba(0, 0, 0, 0.14)',
  knobOff: '#ffffff',
  knobOn: '#ffffff',
};

type Palette = Record<keyof typeof light, string>;

// Apple's iOS dark palette on a warm near-black page (#0F0B0A) instead of pure black: each layer above it a step lighter
// (#1C1C1E, #2C2C2E, #3A3A3C). Text greys are iOS's label colours flattened to solids,
// so icon strokes do not double up where they cross. Ink and "primary" flip to white.
const dark: Palette = {
  ...light,
  primary: '#ffffff',
  primaryActive: '#ffffff',
  accent: '#ffffff',
  accentSoft: '#d1d1d6',
  accentFaint: 'rgba(255, 255, 255, 0.10)',
  ink: '#ffffff',
  body: '#c7c7cc',
  bodyStrong: '#ebebf0',
  muted: '#8d8d93',
  mutedSoft: '#636366',
  hairline: 'rgba(84, 84, 88, 0.60)',
  hairlineSoft: 'rgba(84, 84, 88, 0.45)',
  hairlineStrong: '#48484a',
  canvas: '#0f0b0a',
  canvasSoft: '#0f0b0a',
  canvasDeep: '#2c2c2e',
  surfaceCard: '#1c1c1e',
  surfaceStrong: '#2c2c2e',
  surfaceDarkElevated: '#3a3a3c',
  surfaceGlass: 'rgba(28, 28, 30, 0.85)',
  onPrimary: '#000000',
  onDark: '#ffffff',
  onDarkSoft: '#98989f',
  vinylBody: '#232325',
  miniStroke: '#48484a',
  miniSurface: '#2c2c2e',
  bubble: 'rgba(58, 58, 60, 0.94)',
  track: 'rgba(118, 118, 128, 0.24)',
  switchOff: '#39393d',
  knobOff: '#ffffff',
  knobOn: '#000000',
};

export type ThemeMode = 'light' | 'dark';

/** The palette in use. Read it while rendering; a style built once at startup needs `themed`. */
export const colors: Palette = { ...light };

let mode: ThemeMode = 'light';

export const isDark = () => mode === 'dark';

/** Swap the palette in place. The caller redraws the screens afterwards. */
export function applyTheme(next: ThemeMode) {
  if (next === mode) return;
  mode = next;
  Object.assign(colors, next === 'dark' ? dark : light);
}

/** Module-level styles that use colours: built once for each theme, read by key. */
export function themed<T extends object>(make: () => T): T {
  const built: Partial<Record<ThemeMode, T>> = {};
  return new Proxy({} as T, {
    get: (_, key) => (built[mode] ??= make())[key as keyof T],
  });
}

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
/* Font families                                                              */
/* -------------------------------------------------------------------------- */

// San Francisco, split as Apple splits it: the Text cut below 20pt, where it is
// wider spaced and sturdier, and the Display cut from 20pt up.
export const fonts = {
  display: 'SFProDisplay-Semibold',
  displayBold: 'SFProDisplay-Bold',
  // Legacy key names (inter*) are kept so existing imports keep resolving.
  interRegular: 'SFProText-Regular',
  interMedium: 'SFProText-Medium',
  interSemiBold: 'SFProText-Semibold',
} as const;

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

// Sizes and tracking follow Apple's Human Interface Guidelines: tracking is set
// per size, tight around body text and slightly open on large titles.
export const typography = {
  displayLg: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 48, letterSpacing: 0.37 },
  displayMd: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 37, letterSpacing: 0.4 },
  displaySm: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: 0.07 },
  titleMd: { fontFamily: fonts.interSemiBold, fontSize: 17, lineHeight: 22, letterSpacing: -0.43 },
  titleSm: { fontFamily: fonts.interMedium, fontSize: 15, lineHeight: 20, letterSpacing: -0.23 },
  bodyMd: { fontFamily: fonts.interRegular, fontSize: 15, lineHeight: 20, letterSpacing: -0.23 },
  bodySm: { fontFamily: fonts.interRegular, fontSize: 13, lineHeight: 18, letterSpacing: -0.08 },
  caption: { fontFamily: fonts.interRegular, fontSize: 12, lineHeight: 16, letterSpacing: 0 },
  captionUpper: { fontFamily: fonts.interSemiBold, fontSize: 11, lineHeight: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  button: { fontFamily: fonts.interSemiBold, fontSize: 15, lineHeight: 20, letterSpacing: -0.23 },
  navLink: { fontFamily: fonts.interMedium, fontSize: 13, lineHeight: 18, letterSpacing: -0.08 },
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
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 30,
  // Figma-specific radii
  card: 20, // song-row / list cards
  feature: 40, // home feature cards
  bottomBar: 36, // floating dark tab bar (top corners)
  mini: 24, // mini-player pill
  pill: 9999,
  full: 9999,
} as const;

export type RoundedToken = keyof typeof rounded;

/* -------------------------------------------------------------------------- */
/* Elevation                                                                  */
/* -------------------------------------------------------------------------- */

export const shadows = {
  // Soft light-theme elevation (Figma uses gentle, low-alpha drop shadows).
  card: {
    boxShadow: '0px 4px 24px rgba(0, 0, 0, 0.09)',
    elevation: 3,
  },
  float: {
    boxShadow: '0px 4px 29px rgba(0, 0, 0, 0.29)',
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
  songRowHeight: 60,
  songRowThumb: 35,
  vinylThumb: 35,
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
