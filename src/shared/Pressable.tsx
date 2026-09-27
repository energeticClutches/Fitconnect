import React, { useCallback } from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Motion } from '../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressHaptic = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'none';

const fireHaptic = (kind: PressHaptic) => {
  if (kind === 'none') return;
  // Haptics are unavailable on web and on some emulators; a missing motor must
  // never break the press itself.
  try {
    switch (kind) {
      case 'light':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'selection':
        Haptics.selectionAsync();
        break;
      case 'success':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
    }
  } catch {
    // no-op
  }
};

export interface TouchableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale the element settles to while held. Defaults to `Motion.pressScale`. */
  pressScale?: number;
  /** Opacity while held. Set to 1 to rely on scale alone. */
  pressOpacity?: number;
  /** Which haptic to fire on press-in. `'light'` by default. */
  haptic?: PressHaptic;
}

/**
 * The app's single tappable primitive.
 *
 * `TouchableOpacity` fades on the JS thread and gives no physical feedback, which
 * is the main reason the interface felt inert: a tap dimmed a rectangle and
 * nothing else happened. This scales on the UI thread via Reanimated — so it stays
 * responsive while JS is busy saving a set or querying SQLite — and fires a haptic
 * on press-*in* rather than on release, which is what makes a control feel
 * mechanical rather than laggy.
 *
 * Disabled presses neither animate nor buzz.
 */
export function Touchable({
  style,
  pressScale = Motion.pressScale,
  pressOpacity = 0.92,
  haptic = 'light',
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...props
}: TouchableProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // `react-hooks/immutability` treats a Reanimated shared value as immutable and
  // flags `.value =` outside an effect. Shared values are an external mutable
  // store, and assigning to one in an event handler is the library's documented
  // pattern; the React team has acknowledged the rule misfires here.
  // See facebook/react#34891 and reactwg/react-compiler discussion #14.
  // Suppressed per line rather than per file so a genuine prop mutation in this
  // component would still be caught.
  const handlePressIn = useCallback<NonNullable<PressableProps['onPressIn']>>(
    (event) => {
      if (disabled) return;
      fireHaptic(haptic);
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(pressScale, Motion.spring.press);
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = withTiming(pressOpacity, { duration: Motion.duration.press });
      onPressIn?.(event);
    },
    [disabled, haptic, onPressIn, opacity, pressOpacity, pressScale, scale],
  );

  const handlePressOut = useCallback<NonNullable<PressableProps['onPressOut']>>(
    (event) => {
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(1, Motion.spring.press);
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = withTiming(1, { duration: Motion.duration.fast });
      onPressOut?.(event);
    },
    [onPressOut, opacity, scale],
  );

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle, disabled ? { opacity: 0.45 } : null]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}
