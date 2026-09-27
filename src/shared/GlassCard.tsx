import React from 'react';
import { Platform, StyleSheet, View, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Overlay, Rounded, Spacing } from '../constants/theme';

interface GlassCardProps extends ViewProps {
  /** Accent border and coloured glow. Use for the one card that matters most. */
  glow?: boolean;
  /**
   * Adds a top-down sheen. On a pure-black theme a flat fill has no read; a
   * near-invisible vertical gradient gives the surface a light source and stops
   * stacked cards merging into one grey mass.
   */
  gradient?: boolean;
  /** Removes the default padding for cards that manage their own insets. */
  flush?: boolean;
}

export function GlassCard({
  children,
  style,
  glow = false,
  gradient = false,
  flush = false,
  ...props
}: GlassCardProps) {
  return (
    <View
      style={[styles.card, flush && styles.flush, glow && styles.glow, style]}
      {...props}
    >
      {gradient ? (
        <LinearGradient
          // Roughly a 4% highlight fading to nothing by the midpoint: enough to
          // imply a surface angle, not enough to read as a coloured panel.
          colors={['rgba(255,255,255,0.055)', 'rgba(255,255,255,0.012)', 'transparent']}
          locations={[0, 0.45, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderColor: Overlay.hairline,
    borderWidth: 1,
    borderRadius: Rounded.lg,
    padding: Spacing.marginMobile,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.45,
        shadowRadius: 18,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  flush: {
    padding: 0,
  },
  glow: {
    borderColor: Overlay.primaryBorder,
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 22,
      },
      android: {
        elevation: 10,
      },
    }),
  },
});
