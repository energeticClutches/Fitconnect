import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { buildChartGeometry, percentChange } from '../../core/chartScale';
import { Colors, Overlay, Rounded, Spacing, TabularNums, Typography } from '../../constants/theme';

interface ProgressChartProps {
  values: number[];
  labels: string[];
  /** Suffix for the summary figures, e.g. a weight unit. */
  unit?: string;
  height?: number;
}

/**
 * A line chart of one metric over time.
 *
 * Deliberately static SVG. Animating react-native-svg transform props routes
 * their parsing through Reanimated's value unpacker on the UI thread and throws
 * `invalidTransform`, which cost this codebase two debugging sessions on the
 * streak flame; any motion here belongs on a wrapping RN view instead.
 *
 * The chart sizes itself from its container rather than taking a fixed width, so
 * it survives a rotation and any screen it is dropped into.
 */
export function ProgressChart({ values, labels, unit = '', height = 160 }: ProgressChartProps) {
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const geometry = width > 0 ? buildChartGeometry(values, labels, { width, height }) : null;
  const change = percentChange(values);

  return (
    <View onLayout={onLayout} style={styles.wrapper}>
      {geometry && (
        <>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryValue}>
                {Math.round(values[values.length - 1] * 10) / 10}
                <Text style={styles.summaryUnit}> {unit}</Text>
              </Text>
              <Text style={styles.summaryLabel}>Current</Text>
            </View>
            {change !== null && (
              <View
                style={[
                  styles.changePill,
                  { backgroundColor: change >= 0 ? Overlay.primarySoft : Overlay.errorSoft },
                ]}
              >
                <Text
                  style={[
                    styles.changeText,
                    { color: change >= 0 ? Colors.primary : Colors.error },
                  ]}
                >
                  {change >= 0 ? '+' : ''}
                  {Math.round(change)}%
                </Text>
              </View>
            )}
          </View>

          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={Colors.primary} stopOpacity="0.28" />
                <Stop offset="1" stopColor={Colors.primary} stopOpacity="0" />
              </LinearGradient>
            </Defs>

            <Path d={geometry.areaPath} fill="url(#progressFill)" />
            <Path
              d={geometry.linePath}
              stroke={Colors.primary}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />

            {/* Only the endpoints are marked. A dot per session turns a
                twenty-session history into a dotted mess. */}
            {[geometry.points[0], geometry.points[geometry.points.length - 1]].map((p, i) => (
              <Circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={4}
                fill={Colors.background}
                stroke={Colors.primary}
                strokeWidth={2}
              />
            ))}
          </Svg>

          <View style={styles.axisRow}>
            <Text style={styles.axisLabel}>{geometry.points[0].label}</Text>
            <Text style={styles.axisLabel}>
              {geometry.points[geometry.points.length - 1].label}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  summaryValue: {
    ...Typography.headlineLg,
    ...TabularNums,
    color: Colors.text,
  },
  summaryUnit: {
    ...Typography.labelLg,
    color: Colors.textTertiary,
  },
  summaryLabel: {
    ...Typography.labelLg,
    color: Colors.textTertiary,
  },
  changePill: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    borderRadius: Rounded.full,
  },
  changeText: {
    ...Typography.labelLg,
    ...TabularNums,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.base,
  },
  axisLabel: {
    ...Typography.labelSm,
    color: Colors.textTertiary,
  },
});
