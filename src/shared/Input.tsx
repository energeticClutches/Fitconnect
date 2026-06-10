import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  TextInput, 
  TextInputProps, 
  View, 
  Platform 
} from 'react-native';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  prefix?: string;
}

export function Input({ label, prefix, style, ...props }: InputProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[
        styles.inputWrapper, 
        isFocused && styles.inputWrapperFocused
      ]}>
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor="#646464"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          keyboardAppearance="dark"
          {...props}
        />
      </View>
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
    backgroundColor: Colors.surfaceDim, // #131313
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderRadius: Rounded.default,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  inputWrapperFocused: {
    borderColor: Colors.primary, // Neon Lime
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
    }),
  },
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
});
