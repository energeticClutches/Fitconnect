import React, { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Motion, TabularNums } from '../constants/theme';

interface AnimatedNumberProps {
  value: number;
  style?: StyleProp<TextStyle>;
  /** Decimal places to render. Defaults to 0. */
  decimals?: number;
  /** Insert thousands separators. Defaults to true for integers. */
  separator?: boolean;
  duration?: number;
  prefix?: string;
  suffix?: string;
}

const format = (n: number, decimals: number, separator: boolean) => {
  const fixed = n.toFixed(decimals);
  if (!separator) return fixed;
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
};

/**
 * A metric that counts up to its value rather than snapping to it.
 *
 * Statistics appearing instantly read as static text; the same number counting
 * into place reads as a live measurement, which is most of the difference between
 * a dashboard that feels inert and one that feels instrumented.
 *
 * The tween runs on the UI thread and only the formatted string crosses back to
 * JS, so a screen full of these does not cost a render per frame per metric.
 * Figures are tabular, so the text does not reflow as digits change.
 */
export function AnimatedNumber({
  value,
  style,
  decimals = 0,
  separator = true,
  duration = Motion.duration.celebratory,
  prefix = '',
  suffix = '',
}: AnimatedNumberProps) {
  const progress = useSharedValue(0);
  const [current, setCurrent] = useState(value);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(value, {
      duration,
      // Decelerating: fast off the mark, easing into the final figure.
      easing: Easing.out(Easing.cubic),
    });
  }, [value, duration, progress]);

  useAnimatedReaction(
    () => progress.value,
    (latest) => {
      // Only the raw number crosses back to JS. Formatting it here would run
      // `format` on the UI thread, where a plain JS function is not callable —
      // Worklets throws "Tried to synchronously call a non-worklet function".
      runOnJS(setCurrent)(latest);
    },
    [],
  );

  return (
    <Text style={[TabularNums, style]} allowFontScaling={false}>
      {prefix}
      {format(current, decimals, separator)}
      {suffix}
    </Text>
  );
}
