/**
 * tokens.ts — the single source of truth for the Witkin design system.
 *
 * Design language (Witkin / Figma): light, minimal, editorial. Off-white canvas,
 * near-black ink, soft light cards, and dark "vinyl" accents (the record disks,
 * the floating bottom bar, the mini-player, and the context menu are charcoal on
 * a bright page). Typeface is Space Grotesk.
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

export const colors = {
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
  display: 'SpaceGrotesk_500Medium',
  // Legacy key names (interRegular/Medium/SemiBold) are kept so existing imports
  // keep resolving; they now point at Space Grotesk weights.
  interRegular: 'SpaceGrotesk_400Regular',
  interMedium: 'SpaceGrotesk_500Medium',
  interSemiBold: 'SpaceGrotesk_600SemiBold',
} as const;

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

export const typography = {
  // Page titles (Figma: "Search" / "Library" / player title — Space Grotesk 40).
  displayLg: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.8,
  },
  displayMd: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.4,
  },
  // Section headings (Figma: "History" — Space Grotesk Medium 24).
  displaySm: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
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
  // Figma-specific radii
  card: 15, // song-row / list cards
  feature: 32, // home feature cards
  bottomBar: 30, // floating dark tab bar (top corners)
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
