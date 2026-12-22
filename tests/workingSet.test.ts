/**
 * Warm-up sets must not count towards volume or records.
 *
 * Found by audit: getLastPerformance filtered `is_warmup = 0` but finishWorkout's
 * volume total and PR check did not, so the app reported two different ideas of
 * what the user had lifted.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorkingSet, totalVolume } from '../src/core/workingSet.ts';

const set = (weight: number, reps: number, isCompleted = true, isWarmup = false) => ({
  weight, reps, isCompleted, isWarmup,
});

test('only completed non-warmup sets count', () => {
  assert.equal(isWorkingSet(set(100, 5)), true);
  assert.equal(isWorkingSet(set(100, 5, false)), false, 'unticked set');
  assert.equal(isWorkingSet(set(60, 10, true, true)), false, 'warm-up');
  assert.equal(isWorkingSet(set(60, 10, false, true)), false);
});

test('volume excludes warm-ups', () => {
  const sets = [
    set(40, 10, true, true),   // warm-up: 400 that must not be counted
    set(100, 5),               // 500
    set(100, 5),               // 500
  ];
  assert.equal(totalVolume(sets), 1000);
});

test('volume excludes sets the user never ticked off', () => {
  assert.equal(totalVolume([set(100, 5), set(100, 5, false)]), 500);
});

test('an all-warmup exercise contributes no volume', () => {
  assert.equal(totalVolume([set(40, 10, true, true), set(50, 8, true, true)]), 0);
});

test('bodyweight sets logged without a load contribute nothing', () => {
  assert.equal(totalVolume([set(0, 20)]), 0);
});

test('an empty session has zero volume rather than NaN', () => {
  assert.equal(totalVolume([]), 0);
});
