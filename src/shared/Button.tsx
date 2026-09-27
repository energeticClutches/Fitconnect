import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Overlay, Rounded, Spacing, Typography } from '../constants/theme';
import { Touchable, TouchableProps } from './Pressable';

interface ButtonProps extends Omit<TouchableProps, 'children' | 'haptic'> {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  hapticFeedback?: 'light' | 'medium' | 'success' | 'none';
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  hapticFeedback = 'light',
  style,
  disabled,
  onPress,
  ...props
}: ButtonProps) {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const isBlocked = disabled || loading;

  const contentColor = isPrimary
    ? Colors.textFixedDark
    : isDanger
      ? Colors.error
      : variant === 'ghost'
        ? Colors.textSecondary
        : Colors.text;

  return (
    <Touchable
      style={[
        styles.button,
        size === 'sm' && styles.buttonSm,
        isPrimary && styles.primaryBtn,
        variant === 'secondary' && styles.secondaryBtn,
        variant === 'ghost' && styles.ghostBtn,
        isDanger && styles.dangerBtn,
        style,
      ]}
      // Press feedback is suppressed while loading so a pending button does not
      // invite a second tap it would ignore.
      pressScale={isBlocked ? 1 : undefined}
      haptic={isBlocked ? 'none' : hapticFeedback === 'none' ? 'none' : hapticFeedback}
      onPress={isBlocked ? undefined : onPress}
      disabled={isBlocked}
      accessibilityState={{ disabled: !!isBlocked, busy: loading }}
      accessibilityLabel={title}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <MaterialIcons name={icon} size={18} color={contentColor} /> : null}
          <Text style={[styles.text, size === 'sm' && styles.textSm, { color: contentColor }]}>
            {title}
          </Text>
        </View>
      )}
    </Touchable>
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
  buttonSm: {
    height: 40,
    borderRadius: Rounded.default,
    paddingHorizontal: Spacing.sm,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    // A coloured shadow reads as the control emitting light rather than casting a
    // shadow, which is what gives the accent its lift against pure black.
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  secondaryBtn: {
    backgroundColor: Colors.surfaceContainerLow,
    borderColor: Overlay.hairlineStrong,
    borderWidth: 1,
  },
  ghostBtn: {
    backgroundColor: 'transparent',
  },
  dangerBtn: {
    backgroundColor: Overlay.errorSoft,
    borderColor: Colors.error,
    borderWidth: 1.5,
  },
  text: {
    ...Typography.labelMd,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  textSm: {
    ...Typography.labelSm,
    letterSpacing: 1.2,
  },
});
