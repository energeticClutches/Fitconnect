import test from 'node:test';
import assert from 'node:assert/strict';
import { rulerScale } from '../src/core/rulerScale.ts';

test('marks keep a fifth of the ruler clear on each side for their labels', () => {
  for (const v of [[60, 62.5, 65], [60], [60, 60], [5, 140], [2.5]]) {
    const s = rulerScale(v, 2.5);
    for (const x of v) assert.ok(s.at(x) > 0.2 && s.at(x) < 0.8, `${v}: ${s.at(x)}`);
    assert.ok(s.ticks.length <= 41 && s.ticks.length >= 3);
    assert.ok(s.ticks.every((t) => t.value >= 0));
  }
});
