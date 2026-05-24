import React from 'react';
import { 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  TouchableOpacityProps, 
  ActivityIndicator 
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  hapticFeedback?: 'light' | 'medium' | 'success' | 'none';
}

export function Button({ 
  title, 
  variant = 'primary', 
  loading = false, 
  hapticFeedback = 'light',
  style, 
  disabled,
  onPress,
  ...props 
}: ButtonProps) {
  
  const handlePress = (e: any) => {
    if (disabled || loading) return;
    
    // Tactile haptic feedback trigger
    if (hapticFeedback !== 'none') {
      try {
        if (hapticFeedback === 'light') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } else if (hapticFeedback === 'medium') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } else if (hapticFeedback === 'success') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } catch (err) {
        // Fallback for environments without haptics
      }
    }
    
    if (onPress) {
      onPress(e);
    }
  };

  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  
  return (
    <TouchableOpacity 
      style={[
        styles.button,
        isPrimary && styles.primaryBtn,
        variant === 'secondary' && styles.secondaryBtn,
        isDanger && styles.dangerBtn,
        (disabled || loading) && styles.disabledBtn,
        style
      ]}
      activeOpacity={0.88}
      onPress={handlePress}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#000000' : Colors.primary} />
      ) : (
        <Text style={[
          styles.text,
          isPrimary && styles.primaryText,
          variant === 'secondary' && styles.secondaryText,
          isDanger && styles.dangerText,
        ]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    height: Spacing.touchTarget,
    borderRadius: Rounded.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
  },
  primaryBtn: {
    backgroundColor: Colors.primary, // Neon Lime
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderColor: '#1E1E1E',
    borderWidth: 1.5,
  },
  dangerBtn: {
    backgroundColor: 'transparent',
    borderColor: Colors.error,
    borderWidth: 1.5,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  text: {
    ...Typography.labelMd,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  primaryText: {
    color: Colors.textFixedDark, // Black
    fontWeight: '700',
  },
  secondaryText: {
    color: Colors.text,
  },
  dangerText: {
    color: Colors.error,
  },
});
