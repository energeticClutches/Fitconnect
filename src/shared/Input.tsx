import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors, Motion, Overlay, Rounded, Spacing, Typography } from '../constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  prefix?: string;
  /** Message shown under the field; also turns the border red. */
  error?: string;
}

export function Input({ label, prefix, error, style, onFocus, onBlur, ...props }: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const focus = useSharedValue(0);

  useEffect(() => {
    focus.value = withTiming(isFocused ? 1 : 0, { duration: Motion.duration.fast });
  }, [isFocused, focus]);

  // The focused state previously showed only as an iOS shadow, so on Android the
  // field gave no indication at all of where typing would land.
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      focus.value,
      [0, 1],
      [error ? Colors.error : Overlay.fill, error ? Colors.error : Colors.primary],
    ),
  }));

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Animated.View style={[styles.inputWrapper, borderStyle, isFocused && styles.focusGlow]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={Colors.outline}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          keyboardAppearance="dark"
          selectionColor={Colors.primary}
          accessibilityLabel={label}
          {...props}
        />
      </Animated.View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Spacing.xs,
  },
  label: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  inputWrapper: {
    height: Spacing.touchTarget,
    backgroundColor: Colors.surfaceDim,
    borderWidth: 1,
    borderRadius: Rounded.default,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  focusGlow: Platform.select({
    ios: {
      shadowColor: Colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.2,
      shadowRadius: 10,
    },
    default: {},
  }),
  prefix: {
    ...Typography.bodyLg,
    color: Colors.textSecondary,
    marginRight: Spacing.xs,
  },
  input: {
    flex: 1,
    height: '100%',
    color: Colors.text,
    paddingVertical: 0,
    ...Typography.bodyLg,
  },
  error: {
    ...Typography.labelSm,
    color: Colors.error,
  },
});
