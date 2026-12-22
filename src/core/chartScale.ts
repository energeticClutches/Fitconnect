/**
 * Mapping a series of values onto chart coordinates.
 *
 * Kept out of the component for the same reason the streak and calendar maths
 * are: the interesting failures here are degenerate series -- one session, or
 * several sessions at identical weight -- and those are far easier to pin down
 * in a test than to catch by eye on a device.
 */

export interface ChartPoint {
  x: number;
  y: number;
  value: number;
  label: string;
}

export interface ChartGeometry {
  points: ChartPoint[];
  /** Polyline path through every point. */
  linePath: string;
  /** The same path closed down to the baseline, for the gradient fill. */
  areaPath: string;
  min: number;
  max: number;
}

export interface ChartScaleOptions {
  width: number;
  height: number;
  /** Space reserved inside the viewport so strokes and dots are not clipped. */
  padding?: number;
}

/**
 * Projects [values] onto a chart of the given size.
 *
 * The vertical scale is padded by 10% of the range rather than pinned to the
 * exact minimum and maximum: a line that touches the top and bottom edges of its
 * own box reads as clipped. When every value is identical -- which is the normal
 * state of an exercise held at working weight for a few weeks -- there is no
 * range to scale by, so the series is drawn as a flat line through the middle
 * instead of dividing by zero.
 */
export const buildChartGeometry = (
  values: number[],
  labels: string[],
  { width, height, padding = 8 }: ChartScaleOptions,
): ChartGeometry | null => {
  if (values.length === 0) return null;

  const usableWidth = Math.max(1, width - padding * 2);
  const usableHeight = Math.max(1, height - padding * 2);

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const headroom = (rawMax - rawMin) * 0.1;
  const min = rawMin - headroom;
  const max = rawMax + headroom;
  const range = max - min;

  const points: ChartPoint[] = values.map((value, i) => {
    // A single point sits in the middle horizontally rather than hard against
    // the left edge, where it reads as a rendering error rather than as data.
    const x =
      values.length === 1
        ? padding + usableWidth / 2
        : padding + (usableWidth * i) / (values.length - 1);

    // SVG y grows downward, so a larger value maps to a smaller y.
    const y =
      range === 0
        ? padding + usableHeight / 2
        : padding + usableHeight - ((value - min) / range) * usableHeight;

    return { x, y, value, label: labels[i] ?? '' };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(' ');

  const baseline = (height - padding).toFixed(2);
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(2)},${baseline} L${points[0].x.toFixed(2)},${baseline} Z`
      : '';

  return { points, linePath, areaPath, min: rawMin, max: rawMax };
};

/**
 * Change between the first and last value, as a percentage.
 *
 * Null when there is nothing to compare against, so callers show nothing rather
 * than an authoritative-looking "0%" or "Infinity%" for a single session.
 */
export const percentChange = (values: number[]): number | null => {
  if (values.length < 2) return null;
  const first = values[0];
  const last = values[values.length - 1];
  if (!(first > 0)) return null;
  return ((last - first) / first) * 100;
};
