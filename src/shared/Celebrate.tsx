import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Motion } from '../constants/theme';

interface CelebrateProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Fire a success haptic as the animation lands. Defaults to true. */
  haptic?: boolean;
}

/**
 * A one-shot entrance for the single most important element on a screen.
 *
 * Finishing a workout is the payoff the whole app builds toward, and it
 * previously presented as a static trophy sitting on a static page. This springs
 * the mark in from small with a pronounced overshoot and lands a success haptic
 * on the beat, so the reward is felt as well as seen.
 *
 * Reserved for genuine milestones. Used for ordinary content it would read as
 * noise rather than emphasis.
 */
export function Celebrate({ children, style, haptic = true }: CelebrateProps) {
  const scale = useSharedValue(0.4);
  const opacity = useSharedValue(0);
  const rotate = useSharedValue(-12);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: Motion.duration.fast });
    scale.value = withSpring(1, Motion.spring.bouncy);
    rotate.value = withSequence(
      withSpring(6, Motion.spring.bouncy),
      withSpring(0, Motion.spring.entrance),
    );

    if (!haptic) return;
    // Slightly behind the visual so the buzz coincides with the overshoot
    // rather than the start of the motion.
    const timer = setTimeout(() => {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Devices without a haptic motor still see the animation.
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [haptic, opacity, rotate, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
