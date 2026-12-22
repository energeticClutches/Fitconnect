/**
 * Tests for progress-chart geometry.
 *
 * The cases that matter are the degenerate ones: a user with a single logged
 * session, and a user who has held the same working weight for weeks. Both are
 * completely normal states for a lifting app and both divide by zero under the
 * obvious implementation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChartGeometry, percentChange } from '../src/core/chartScale.ts';

const size = { width: 300, height: 100, padding: 10 };
const labels = (n: number) => Array.from({ length: n }, (_, i) => `d${i}`);

test('an empty series produces no geometry rather than an empty chart frame', () => {
  assert.equal(buildChartGeometry([], [], size), null);
});

test('a single session is plotted in the middle rather than against the edge', () => {
  const g = buildChartGeometry([100], labels(1), size)!;
  assert.equal(g.points.length, 1);
  assert.equal(g.points[0].x, 10 + 280 / 2);
  assert.equal(g.points[0].y, 10 + 80 / 2, 'and vertically centred, having no range');
});

test('an unchanging weight draws a flat line instead of dividing by zero', () => {
  const g = buildChartGeometry([80, 80, 80, 80], labels(4), size)!;
  const ys = g.points.map(p => p.y);
  assert.ok(ys.every(y => Number.isFinite(y)), `non-finite y in ${JSON.stringify(ys)}`);
  assert.equal(new Set(ys).size, 1, 'every point should sit at the same height');
});

test('a rising series rises on screen', () => {
  const g = buildChartGeometry([60, 70, 80], labels(3), size)!;
  // SVG y grows downward, so improvement means a decreasing y.
  assert.ok(g.points[0].y > g.points[1].y);
  assert.ok(g.points[1].y > g.points[2].y);
});

test('points stay inside the padded box', () => {
  const g = buildChartGeometry([50, 120, 65, 200, 30], labels(5), size)!;
  for (const p of g.points) {
    assert.ok(p.x >= 10 && p.x <= 290, `x out of bounds: ${p.x}`);
    assert.ok(p.y >= 10 && p.y <= 90, `y out of bounds: ${p.y}`);
  }
});

test('the extremes are never flush against the top and bottom edges', () => {
  const g = buildChartGeometry([50, 100], labels(2), size)!;
  const ys = g.points.map(p => p.y);
  assert.ok(Math.min(...ys) > 10, 'the highest point should have headroom');
  assert.ok(Math.max(...ys) < 90, 'the lowest point should have headroom');
});

test('reported min and max are the real values, not the padded scale', () => {
  const g = buildChartGeometry([50, 100], labels(2), size)!;
  assert.equal(g.min, 50);
  assert.equal(g.max, 100);
});

test('the path starts with a move and continues with lines', () => {
  const g = buildChartGeometry([10, 20, 30], labels(3), size)!;
  assert.match(g.linePath, /^M/);
  assert.equal(g.linePath.match(/L/g)?.length, 2);
  assert.match(g.areaPath, /Z$/, 'the fill path must be closed');
});

test('labels travel with their points', () => {
  const g = buildChartGeometry([1, 2], ['Mon', 'Wed'], size)!;
  assert.deepEqual(g.points.map(p => p.label), ['Mon', 'Wed']);
});

test('percent change needs two points to mean anything', () => {
  assert.equal(percentChange([]), null);
  assert.equal(percentChange([100]), null);
  assert.equal(percentChange([0, 50]), null, 'no sensible baseline from zero');
});

test('percent change reports real movement in both directions', () => {
  assert.equal(percentChange([100, 110]), 10);
  assert.equal(percentChange([100, 90]), -10);
  assert.equal(percentChange([100, 100]), 0);
});
