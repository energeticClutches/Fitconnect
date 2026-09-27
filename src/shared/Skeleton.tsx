import React, { useEffect } from 'react';
import { DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Colors, Overlay, Rounded, Spacing } from '../constants/theme';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A placeholder block that pulses while real data loads.
 *
 * Screens here previously rendered blank and then popped fully formed, which
 * reads as a stall followed by a jolt. A skeleton communicates both that work is
 * happening and what shape the result will take, so the arrival of real content
 * is a substitution rather than a layout change.
 *
 * The pulse runs entirely on the UI thread, which matters because the thing being
 * waited on is usually a synchronous SQLite read occupying the JS thread — a
 * JS-driven spinner would freeze exactly when it needs to move.
 */
export function Skeleton({ width = '100%', height = 16, radius = Rounded.default, style }: SkeletonProps) {
  const pulse = useSharedValue(0.4);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[
        { width, height, borderRadius: radius, backgroundColor: Colors.surfaceContainerHigh },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** A card-shaped skeleton matching the proportions of `GlassCard` content. */
export function SkeletonCard({ lines = 3, style }: { lines?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      <Skeleton width="55%" height={20} />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          width={i === lines - 1 ? '40%' : '100%'}
          height={12}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderColor: Overlay.hairline,
    borderWidth: 1,
    borderRadius: Rounded.lg,
    padding: Spacing.marginMobile,
    gap: Spacing.xs,
  },
});
