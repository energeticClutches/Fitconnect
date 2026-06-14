import { Platform } from 'react-native';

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
  error: '#ffb4ab',
  errorContainer: '#93000a',
  onError: '#690005',
} as const;

export const Typography = {
  displayLg: {
    fontSize: 48,
    fontWeight: '800' as const,
    lineHeight: 56,
    letterSpacing: -1.92, // -0.04em
  },
  headlineLg: {
    fontSize: 32,
    fontWeight: '700' as const,
    lineHeight: 40,
    letterSpacing: -0.64, // -0.02em
  },
  headlineLgMobile: {
    fontSize: 28,
    fontWeight: '700' as const,
    lineHeight: 36,
    letterSpacing: -0.56, // -0.02em
  },
  headlineMd: {
    fontSize: 24,
    fontWeight: '600' as const,
    lineHeight: 32,
    letterSpacing: -0.24, // -0.01em
  },
  headlineSm: {
    fontSize: 20,
    fontWeight: '500' as const,
    lineHeight: 28,
  },
  titleLg: {
    fontSize: 22,
    fontWeight: '600' as const,
    lineHeight: 28,
  },
  titleMd: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  bodyLg: {
    fontSize: 18,
    fontWeight: '400' as const,
    lineHeight: 28,
    letterSpacing: 0,
  },
  bodyMd: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
    letterSpacing: 0,
  },

  bodySm: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },
  labelLg: {
    fontSize: 14,
    fontWeight: '500' as const,
    lineHeight: 20,
  },
  labelMd: {
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 20,
    letterSpacing: 0.28, // 0.02em
  },
  labelSm: {
    fontSize: 12,
    fontWeight: '500' as const,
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

