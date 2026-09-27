import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Overlay, Rounded, Spacing, Typography } from '../constants/theme';

interface ToastProps {
  visible: boolean;
  message: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onHide: () => void;
  /** Milliseconds on screen before auto-dismiss. */
  duration?: number;
}

/**
 * A transient confirmation banner.
 *
 * Purely positive outcomes ("saved", "copied") do not need a decision, so a modal
 * alert is the wrong instrument: it interrupts, steals focus and demands a tap to
 * clear something the user already knew. A toast confirms and withdraws.
 */
export function Toast({ visible, message, icon = 'check-circle', onHide, duration = 2200 }: ToastProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onHide, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onHide]);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(18)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.wrapper, { top: insets.top + Spacing.xs }]}
    >
      <View style={styles.toast}>
        <MaterialIcons name={icon} size={18} color={Colors.primary} />
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.sm,
    right: Spacing.sm,
    alignItems: 'center',
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceContainerHigh,
    borderColor: Overlay.primaryBorder,
    borderWidth: 1,
    borderRadius: Rounded.full,
    paddingVertical: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm,
    maxWidth: 420,
  },
  text: {
    ...Typography.labelLg,
    color: Colors.text,
    flexShrink: 1,
  },
});
