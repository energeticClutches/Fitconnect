import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Motion } from '../constants/theme';

interface RevealProps {
  children: React.ReactNode;
  /** Position in a list. Each item waits `index * Motion.stagger` ms. */
  index?: number;
  /** Distance in px the content travels upward as it fades in. */
  offset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Fades and lifts content into place, optionally staggered by list position.
 *
 * A list that appears all at once gives the eye no reading order. Offsetting each
 * row by a few dozen milliseconds draws the gaze down the list in the order the
 * content should be read, and it costs nothing after first paint.
 *
 * The stagger is capped so a long history list does not leave the final rows
 * waiting seconds to appear.
 */
export function Reveal({ children, index = 0, offset = 14, style }: RevealProps) {
  const progress = useSharedValue(0);
  const translate = useSharedValue(offset);

  useEffect(() => {
    // Cap the cascade at ~8 items; beyond that everything arrives together.
    const delay = Math.min(index, 8) * Motion.stagger;
    progress.value = withDelay(delay, withTiming(1, { duration: Motion.duration.base }));
    translate.value = withDelay(delay, withSpring(0, Motion.spring.entrance));
  }, [index, progress, translate]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: translate.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
