/** Geometry for the load ruler: where last time, today and the record sit on one scale. */
export interface RulerScale {
  from: number;
  to: number;
  ticks: { value: number; major: boolean }[];
  /** Position of a value, 0 to 1. */
  at: (value: number) => number;
}

/**
 * The range leaves about a quarter of the width clear on either side, which is where
 * the labels for the outermost marks go. Ticks are the user's own load step.
 */
export const rulerScale = (values: number[], step: number): RulerScale => {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(hi - lo, step * 4);
  const mid = (lo + hi) / 2;
  const from = mid - span * 0.95;
  const to = mid + span * 0.95;

  // Rulers over a wide range thin their ticks instead of turning solid.
  let every = step;
  while ((to - from) / every > 40) every *= 2;
  const ticks: { value: number; major: boolean }[] = [];
  for (let i = Math.ceil(from / every); i * every <= to; i++) {
    if (i >= 0) ticks.push({ value: i * every, major: i % 4 === 0 });
  }
  return { from, to, ticks, at: (v) => (v - from) / (to - from) };
};
