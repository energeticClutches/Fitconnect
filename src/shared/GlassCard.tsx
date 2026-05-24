import React from 'react';
import { StyleSheet, View, ViewProps, Platform } from 'react-native';
import { Colors, Rounded, Spacing } from '../constants/theme';

interface GlassCardProps extends ViewProps {
  glow?: boolean;
}

export function GlassCard({ children, style, glow = false, ...props }: GlassCardProps) {
  return (
    <View 
      style={[
        styles.card, 
        glow && styles.glow, 
        style
      ]} 
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderRadius: Rounded.lg,
    padding: Spacing.marginMobile,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  glow: {
    borderColor: 'rgba(202, 243, 0, 0.3)', // Glow at 30% border opacity
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.25,
        shadowRadius: 15,
      },
      android: {
        // Subtle glow simulation on Android via border outline
        elevation: 8,
      },
    }),
  },
});
