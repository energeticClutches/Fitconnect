import { Platform } from 'react-native';
import type { FontVariant } from 'react-native';

export const Colors = {
  // Pure Black for OLED-optimized background
  background: '#000000',
  onBackground: '#e5e2e1',
  
  // Neon Lime Primary ACCENT
  primary: '#caf300', // Neon Lime (mapped to primary-container in mocks)
  onPrimary: '#171e00',
  
  // Floating Card Surface
  surface: '#1E1E1E',
  surfaceDim: '#131313',
  surfaceContainerLow: '#1c1b1b',
  surfaceContainer: '#201f1f',
  surfaceContainerHigh: '#2a2a2a',
  surfaceContainerHighest: '#353534',
  
  // Text Colors
  text: '#e5e2e1',
  textSecondary: '#c5c9ac', // on-surface-variant
  textTertiary: '#8f9378',
  textFixedDark: '#1b1b1b',
  
  // System / Accents
  outline: '#8f9378',
  outlineVariant: '#444932',
  // Semantic accents. These existed only as stray hex literals in screens
  // (#fb8c00, #b388ff, #84ffff, #ff6b00, #ff4d4f); naming them keeps the palette
  // closed so a new screen cannot invent a seventh 'orange'.
  success: '#caf300',
  warning: '#fb8c00',
  info: '#84ffff',
  streak: '#ff6b00',
  accentViolet: '#b388ff',

  error: '#ffb4ab',
  errorContainer: '#93000a',
  onError: '#690005',
} as const;

export const Typography = {
  displayLg: {
    fontSize: 48,
    fontWeight: '800' as const,
    fontFamily: 'Inter-Black',
    lineHeight: 56,
    letterSpacing: -1.92, // -0.04em
  },
  headlineLg: {
    fontSize: 32,
    fontWeight: '700' as const,
    fontFamily: 'Inter-Bold',
    lineHeight: 40,
    letterSpacing: -0.64, // -0.02em
  },
  headlineLgMobile: {
    fontSize: 28,
    fontWeight: '700' as const,
    fontFamily: 'Inter-Bold',
    lineHeight: 36,
    letterSpacing: -0.56, // -0.02em
  },
  headlineMd: {
    fontSize: 24,
    fontWeight: '600' as const,
    fontFamily: 'Inter-SemiBold',
    lineHeight: 32,
    letterSpacing: -0.24, // -0.01em
  },
  headlineSm: {
    fontSize: 20,
    fontWeight: '500' as const,
    fontFamily: 'Inter-Medium',
    lineHeight: 28,
  },
  titleLg: {
    fontSize: 22,
    fontWeight: '600' as const,
    fontFamily: 'Inter-SemiBold',
    lineHeight: 28,
  },
  titleMd: {
    fontSize: 16,
    fontWeight: '600' as const,
    fontFamily: 'Inter-SemiBold',
    lineHeight: 24,
  },
  bodyLg: {
    fontSize: 18,
    fontWeight: '400' as const,
    fontFamily: 'Inter-Regular',
    lineHeight: 28,
    letterSpacing: 0,
  },
  bodyMd: {
    fontSize: 16,
    fontWeight: '400' as const,
    fontFamily: 'Inter-Regular',
    lineHeight: 24,
    letterSpacing: 0,
  },

  bodySm: {
    fontSize: 12,
    fontWeight: '400' as const,
    fontFamily: 'Inter-Regular',
    lineHeight: 16,
  },
  labelLg: {
    fontSize: 14,
    fontWeight: '500' as const,
    fontFamily: 'Inter-Medium',
    lineHeight: 20,
  },
  labelMd: {
    fontSize: 14,
    fontWeight: '600' as const,
    fontFamily: 'Inter-SemiBold',
    lineHeight: 20,
    letterSpacing: 0.28, // 0.02em
  },
  labelSm: {
    fontSize: 12,
    fontWeight: '500' as const,
    fontFamily: 'Inter-Medium',
    lineHeight: 16,
    letterSpacing: 0.6, // 0.05em
  },
  sizes: {
    sm: 12,
    md: 16,
    lg: 20,
    xl: 24,
  }
} as const;

export const Rounded = {
  sm: 4,
  default: 8,
  md: 12,
  lg: 16, // Standard card border radius
  xl: 24,
  full: 9999,
} as const;

export const Spacing = {
  base: 4,
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
  touchTarget: 56,
  gutter: 16,
  marginMobile: 20,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;


/**
 * Translucent overlays. Previously written inline as one-off rgba() strings that
 * drifted between screens (0.05 / 0.08 / 0.1 / 0.12 all used for "hairline border").
 */
export const Overlay = {
  hairline: 'rgba(255, 255, 255, 0.08)',
  hairlineStrong: 'rgba(255, 255, 255, 0.14)',
  fill: 'rgba(255, 255, 255, 0.05)',
  fillStrong: 'rgba(255, 255, 255, 0.10)',
  scrim: 'rgba(0, 0, 0, 0.72)',
  primaryFaint: 'rgba(202, 243, 0, 0.06)',
  primarySoft: 'rgba(202, 243, 0, 0.14)',
  primaryGlow: 'rgba(202, 243, 0, 0.22)',
  primaryBorder: 'rgba(202, 243, 0, 0.32)',
  errorSoft: 'rgba(255, 180, 171, 0.12)',
  errorBorder: 'rgba(255, 180, 171, 0.32)',
  warningSoft: 'rgba(251, 140, 0, 0.10)',
  violetSoft: 'rgba(179, 136, 255, 0.13)',
  infoSoft: 'rgba(132, 255, 255, 0.11)',
} as const;

/**
 * Motion. A premium interface reads as premium largely because every transition
 * shares a duration and a curve; ad-hoc numbers per screen are what make an app
 * feel assembled rather than designed.
 *
 * Durations follow Material 3's emphasis scale. `press` is deliberately near the
 * floor of human perception so a tap feels instant rather than animated.
 */
export const Motion = {
  duration: {
    press: 90,
    fast: 150,
    base: 220,
    slow: 320,
    celebratory: 600,
  },
  /** Spring configs for Reanimated `withSpring`. */
  spring: {
    /** Tap feedback: no visible overshoot. */
    press: { damping: 22, stiffness: 420, mass: 0.6 },
    /** Entrances: a trace of overshoot reads as physical. */
    entrance: { damping: 18, stiffness: 180, mass: 0.9 },
    /** Celebrations: pronounced bounce. */
    bouncy: { damping: 11, stiffness: 160, mass: 0.9 },
  },
  /** Per-item offset for staggered list entrances, in ms. */
  stagger: 45,
  /** Scale a pressable settles to while held. */
  pressScale: 0.97,
} as const;

/**
 * Maps a Typography weight onto the matching loaded Inter face.
 *
 * React Native on Android does not synthesise weights for a custom family: it
 * silently renders the one face it was given. Styles must therefore name the face
 * explicitly rather than relying on `fontWeight`.
 */
export const FontFamily = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  black: 'Inter-Black',
} as const;

/**
 * Tabular figures. Every digit occupies the same advance width, so a counting
 * metric (steps, timers, volume) does not jitter horizontally as it changes.
 * Spread onto any Text that displays a live number.
 */
export const TabularNums: { fontVariant: FontVariant[] } = {
  fontVariant: ['tabular-nums'],
};

/**
 * Data-visualisation ramp for the 1-10 session quality rating.
 *
 * The previous ramp ran red -> orange -> yellow -> two greens, a generic traffic
 * light borrowed from no part of this product's palette. It also terminated in a
 * muted forest green, so the *best* possible result was the dullest cell on the
 * calendar. This ramp keeps red for genuinely poor sessions and resolves into the
 * brand lime, making a strong month read as the accent colour lighting up.
 */
export const QualityScale = {
  empty: '#22242a',
  poor: '#e5484d',
  fair: '#fb8c00',
  good: '#e3c700',
  great: '#9bd318',
  elite: '#caf300',
} as const;

/**
 * Achievement tiers. Named so a new badge cannot introduce a fourth "gold".
 */
export const TierColors = {
  bronze: '#b08d57',
  silver: '#9aa3b2',
  gold: '#f5b301',
} as const;
