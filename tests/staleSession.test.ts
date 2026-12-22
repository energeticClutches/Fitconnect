/**
 * Closing workouts the user walked away from.
 *
 * A session left open overnight was restored the next day with an eighteen-hour
 * timer. These pin down which sessions are closed, and whether they are kept.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABANDON_AFTER_MS,
  abandonOutcome,
  isAbandoned,
  lastActivityOf,
} from '../src/core/staleSession.ts';

const HOUR = 60 * 60 * 1000;

const set = (isCompleted: boolean) => ({
  setIndex: 0,
  weight: 60,
  reps: 8,
  isCompleted,
  isWarmup: false,
  isFailure: false,
});

const session = (opts: { start: number; last?: number; completed?: boolean[] }) => ({
  startTime: opts.start,
  lastActivityAt: opts.last,
  exercises: [
    {
      exerciseId: 1,
      name: 'Bench Press',
      category: 'Chest',
      iconName: 'fitness-center',
      sets: (opts.completed ?? []).map(set),
    },
  ],
});

test('a session is judged from its last edit, not its start', () => {
  const s = session({ start: 0, last: 2 * HOUR });
  assert.equal(lastActivityOf(s), 2 * HOUR);
  // Four hours in, but edited two hours ago: still live.
  assert.equal(isAbandoned(s, 4 * HOUR), false);
});

test('a long session that is still being logged is never closed', () => {
  const s = session({ start: 0, last: 5 * HOUR, completed: [true] });
  assert.equal(abandonOutcome(s, 5 * HOUR + 60_000), 'keep');
});

test('a session saved before activity was tracked falls back to its start', () => {
  const s = session({ start: 0 });
  assert.equal(lastActivityOf(s), 0);
  assert.equal(isAbandoned(s, 18 * HOUR), true);
});

test('the threshold itself is still live; just past it is abandoned', () => {
  const s = session({ start: 0, last: 0 });
  assert.equal(isAbandoned(s, ABANDON_AFTER_MS), false);
  assert.equal(isAbandoned(s, ABANDON_AFTER_MS + 1), true);
});

test('an abandoned session with a ticked-off set is saved', () => {
  const s = session({ start: 0, last: HOUR, completed: [true, false] });
  assert.equal(abandonOutcome(s, 18 * HOUR), 'save');
});

test('an abandoned session with nothing ticked off is discarded', () => {
  // Typed-in but unticked rows are not logged work.
  const s = session({ start: 0, last: HOUR, completed: [false, false] });
  assert.equal(abandonOutcome(s, 18 * HOUR), 'discard');
});

test('a clock set backwards cannot make activity precede the start', () => {
  const s = session({ start: 10 * HOUR, last: 1 * HOUR });
  assert.equal(lastActivityOf(s), 10 * HOUR);
});
