import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '../constants/theme';

interface RestProgressBarProps {
  /** Epoch ms the rest period ends, or null when not resting. */
  deadline: number | null;
  /** Full length of the rest period in seconds. */
  totalSeconds: number;
}

/**
 * The depleting bar under the rest countdown.
 *
 * The countdown text is driven by a 500ms JS interval, which is right for text —
 * it only ever shows whole seconds. Binding the bar's width to that same state
 * made it advance in visible half-second steps, and every step competed with
 * whatever the user was typing into a weight field on the same screen.
 *
 * This runs one continuous UI-thread animation anchored to the real deadline, so
 * it stays smooth while JS is busy and cannot drift away from the number beside
 * it.
 */
export function RestProgressBar({ deadline, totalSeconds }: RestProgressBarProps) {
  const progress = useSharedValue(1);

  useEffect(() => {
    if (deadline === null) {
      progress.value = 1;
      return;
    }
    const remainingMs = Math.max(0, deadline - Date.now());
    const total = Math.max(totalSeconds, 1) * 1000;

    // Start from however much is genuinely left. Adding 30s mid-rest re-runs
    // this with a later deadline, so the bar jumps up and resumes rather than
    // restarting from full.
    progress.value = Math.min(1, remainingMs / total);
    progress.value = withTiming(0, {
      duration: remainingMs,
      easing: Easing.linear,
    });
  }, [deadline, totalSeconds, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, animatedStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 4,
    width: '100%',
    backgroundColor: Colors.surfaceContainerHigh,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    width: '100%',
    backgroundColor: Colors.primary,
    // Scaling from the left edge keeps the bar anchored while it depletes;
    // scaleX is a transform, so it animates without triggering layout.
    transformOrigin: 'left',
  },
});
