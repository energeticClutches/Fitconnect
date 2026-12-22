import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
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
    // The sheet itself is deliberately not given a Reanimated entering/exiting
    // layout animation. A SlideInDown on the sheet left its touch region at the
    // off-screen position it animated from, so every button in every
    // confirmation was unreachable: the sheet could be dismissed by tapping the
    // scrim but never confirmed. The Modal's own fade moves nothing, so the hit
    // region matches what is on screen.
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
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

        <View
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
        </View>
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
    // Above the dismiss scrim for both drawing and hit-testing. The scrim is an
    // absolutely positioned full-screen sibling, and without an explicit order
    // it swallowed the taps aimed at the sheet's own buttons -- leaving every
    // confirmation dismissable but impossible to confirm. `elevation` is what
    // Android orders touch by; `zIndex` covers iOS.
    zIndex: 1,
    elevation: 1,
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
