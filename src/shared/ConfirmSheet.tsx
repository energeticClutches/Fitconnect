import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Motion, Overlay, Rounded, Spacing, Typography } from '../constants/theme';
import { Button } from './Button';
import { Touchable } from './Pressable';

export interface SheetAction {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}

interface ConfirmSheetProps {
  visible: boolean;
  onDismiss: () => void;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  message: string;
  actions: SheetAction[];
}

/**
 * An in-app bottom sheet standing in for `Alert.alert`.
 *
 * A system alert is rendered by the OS, so it arrives in the platform's typeface
 * and chrome and visibly does not belong to the app — on a pure-black themed
 * product it lands as a bright grey rectangle. Owning the surface keeps the
 * palette, the font and the motion continuous at exactly the moment the user is
 * being asked to make a decision.
 *
 * Tapping the scrim dismisses, matching the platform convention for a
 * non-destructive escape.
 */
export function ConfirmSheet({
  visible,
  onDismiss,
  icon,
  title,
  message,
  actions,
}: ConfirmSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <Animated.View
        entering={FadeIn.duration(Motion.duration.fast)}
        exiting={FadeOut.duration(Motion.duration.fast)}
        style={styles.scrim}
      >
        <Touchable
          style={styles.scrimTouch}
          onPress={onDismiss}
          haptic="none"
          pressScale={1}
          pressOpacity={1}
          accessibilityLabel="Dismiss"
        >
          <View />
        </Touchable>

        <Animated.View
          entering={SlideInDown.springify().damping(Motion.spring.entrance.damping)}
          exiting={SlideOutDown.duration(Motion.duration.base)}
          style={[styles.sheet, { paddingBottom: Math.max(Spacing.md, insets.bottom + Spacing.sm) }]}
        >
          <View style={styles.grabber} />

          {icon ? (
            <View style={styles.iconRing}>
              <MaterialIcons name={icon} size={26} color={Colors.primary} />
            </View>
          ) : null}

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            {actions.map((action) => (
              <Button
                key={action.label}
                title={action.label}
                variant={action.variant ?? 'primary'}
                onPress={action.onPress}
              />
            ))}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: Overlay.scrim,
    justifyContent: 'flex-end',
  },
  scrimTouch: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    backgroundColor: Colors.surfaceContainer,
    borderTopLeftRadius: Rounded.xl,
    borderTopRightRadius: Rounded.xl,
    borderTopWidth: 1,
    borderColor: Overlay.hairline,
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.xs,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.fillStrong,
    marginBottom: Spacing.sm,
  },
  iconRing: {
    width: 56,
    height: 56,
    borderRadius: Rounded.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Overlay.primarySoft,
    borderWidth: 1,
    borderColor: Overlay.primaryBorder,
    marginBottom: Spacing.base,
  },
  title: {
    ...Typography.titleLg,
    color: Colors.text,
    textAlign: 'center',
  },
  message: {
    ...Typography.bodyMd,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  actions: {
    alignSelf: 'stretch',
    gap: Spacing.xs,
  },
});
