import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Overlay, Rounded, Spacing, Typography } from '../constants/theme';
import { Touchable } from './Pressable';

interface ToastProps {
  visible: boolean;
  message: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onHide: () => void;
  /** Milliseconds on screen before auto-dismiss. */
  duration?: number;
  /**
   * An optional single action, such as undoing what the toast is reporting.
   *
   * Its presence makes the banner interactive; without one it stays transparent
   * to touches so it cannot intercept a tap meant for the screen beneath.
   */
  action?: { label: string; onPress: () => void };
}

/**
 * A transient confirmation banner.
 *
 * Purely positive outcomes ("saved", "copied") do not need a decision, so a modal
 * alert is the wrong instrument: it interrupts, steals focus and demands a tap to
 * clear something the user already knew. A toast confirms and withdraws.
 */
export function Toast({ visible, message, icon = 'check-circle', onHide, duration = 2200, action }: ToastProps) {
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
      pointerEvents={action ? 'box-none' : 'none'}
      accessibilityLiveRegion="polite"
      style={[styles.wrapper, { top: insets.top + Spacing.xs }]}
    >
      <View style={styles.toast}>
        <MaterialIcons name={icon} size={18} color={Colors.primary} />
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
        {action && (
          <Touchable
            haptic="selection"
            onPress={() => {
              action.onPress();
              onHide();
            }}
            style={styles.action}
            accessibilityLabel={action.label}
          >
            <Text style={styles.actionText}>{action.label}</Text>
          </Touchable>
        )}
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
  action: {
    paddingVertical: 2,
    paddingHorizontal: Spacing.xs,
    marginLeft: 2,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primarySoft,
  },
  actionText: {
    ...Typography.labelLg,
    color: Colors.primary,
  },
});
