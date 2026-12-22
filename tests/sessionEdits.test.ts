/**
 * Edits to an in-progress workout.
 *
 * Found by running the app: a weight typed into a set reverted as soon as the
 * field lost focus, so changing a weight was effectively impossible. The cause
 * was these edits mutating nested state in place -- the outer array was copied,
 * but the exercise object and its `sets` array kept their identity, so the
 * memoised exercise card never saw the change.
 *
 * Most of what follows therefore asserts *identity*, not just values: the values
 * were always right, and that is precisely why the bug was invisible in the
 * store and only showed up on screen.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  withSetAdded,
  withSetRemoved,
  withSetRestored,
  withSetUpdated,
} from '../src/core/sessionEdits.ts';
import type { ExerciseSetState, WorkoutExerciseState } from '../src/core/sessionEdits.ts';

const set = (setIndex: number, weight = 0, reps = 0): ExerciseSetState => ({
  setIndex,
  weight,
  reps,
  isCompleted: false,
  isWarmup: false,
  isFailure: false,
});

const exercise = (exerciseId: number, sets: ExerciseSetState[]): WorkoutExerciseState => ({
  exerciseId,
  name: `Exercise ${exerciseId}`,
  category: 'Chest',
  iconName: 'fitness-center',
  sets,
});

/** Two exercises of three sets each, the shape of a real session. */
const session = (): WorkoutExerciseState[] => [
  exercise(1, [set(0), set(1), set(2)]),
  exercise(2, [set(0), set(1), set(2)]),
];

// --- the regression itself -------------------------------------------------

test('updating a weight gives the list, the exercise and the sets new identities', () => {
  const before = session();
  const after = withSetUpdated(before, 0, 1, { weight: 102.5 });

  assert.notEqual(after, before, 'the list must be new');
  assert.notEqual(after[0], before[0], 'the edited exercise must be new');
  assert.notEqual(after[0].sets, before[0].sets, 'the sets array must be new');
  assert.notEqual(after[0].sets[1], before[0].sets[1], 'the edited set must be new');
});

test('the original session is left completely untouched', () => {
  const before = session();
  const snapshot = JSON.stringify(before);
  withSetUpdated(before, 0, 1, { weight: 102.5 });
  assert.equal(JSON.stringify(before), snapshot, 'edits must not write through to the input');
});

test('untouched exercises and sets keep their identity', () => {
  const before = session();
  const after = withSetUpdated(before, 0, 1, { weight: 60 });

  assert.equal(after[1], before[1], 'the other exercise should not be rebuilt');
  assert.equal(after[0].sets[0], before[0].sets[0], 'the other sets should not be rebuilt');
  assert.equal(after[0].sets[2], before[0].sets[2]);
});

// --- values ----------------------------------------------------------------

test('a weight edit changes only the weight', () => {
  const after = withSetUpdated(session(), 0, 1, { weight: 102.5 });
  assert.deepEqual(after[0].sets[1], { ...set(1), weight: 102.5 });
});

test('a decimal weight survives intact', () => {
  const after = withSetUpdated(session(), 0, 0, { weight: 2.5 });
  assert.equal(after[0].sets[0].weight, 2.5);
});

test('zero is a value, not an absence', () => {
  const after = withSetUpdated(session(), 0, 0, { weight: 0, reps: 0 });
  assert.equal(after[0].sets[0].weight, 0);
  assert.equal(after[0].sets[0].reps, 0);
});

test('weight and reps can be edited independently', () => {
  let s = session();
  s = withSetUpdated(s, 0, 0, { weight: 80 });
  s = withSetUpdated(s, 0, 0, { reps: 8 });
  assert.equal(s[0].sets[0].weight, 80, 'the earlier weight must survive the reps edit');
  assert.equal(s[0].sets[0].reps, 8);
});

test('successive edits to one field accumulate, as typing does', () => {
  let s = session();
  for (const w of [1, 10, 102, 102.5]) s = withSetUpdated(s, 0, 2, { weight: w });
  assert.equal(s[0].sets[2].weight, 102.5);
});

test('editing one exercise leaves the other alone', () => {
  const after = withSetUpdated(session(), 1, 0, { weight: 50 });
  assert.equal(after[0].sets[0].weight, 0);
  assert.equal(after[1].sets[0].weight, 50);
});

test('completion and warm-up flags edit like any other field', () => {
  let s = withSetUpdated(session(), 0, 0, { isCompleted: true });
  assert.equal(s[0].sets[0].isCompleted, true);
  s = withSetUpdated(s, 0, 0, { isWarmup: true });
  assert.equal(s[0].sets[0].isWarmup, true);
  assert.equal(s[0].sets[0].isCompleted, true, 'flags must not clobber each other');
});

// --- out of range ----------------------------------------------------------

test('an edit to a set that no longer exists is ignored', () => {
  const before = session();
  assert.equal(withSetUpdated(before, 0, 99, { weight: 100 }), before);
  assert.equal(withSetUpdated(before, 99, 0, { weight: 100 }), before);
  assert.equal(withSetUpdated(before, -1, 0, { weight: 100 }), before);
});

// --- add / remove / restore ------------------------------------------------

test('a new set repeats the previous one and is numbered after it', () => {
  const s = withSetAdded(withSetUpdated(session(), 0, 2, { weight: 90, reps: 5 }), 0);
  assert.equal(s[0].sets.length, 4);
  assert.deepEqual(
    { weight: s[0].sets[3].weight, reps: s[0].sets[3].reps, setIndex: s[0].sets[3].setIndex },
    { weight: 90, reps: 5, setIndex: 3 },
  );
  assert.equal(s[0].sets[3].isCompleted, false, 'a fresh set is not already done');
});

test('the first set of an empty exercise falls back to sensible defaults', () => {
  const s = withSetAdded([exercise(1, [])], 0);
  assert.deepEqual(
    { weight: s[0].sets[0].weight, reps: s[0].sets[0].reps, setIndex: s[0].sets[0].setIndex },
    { weight: 0, reps: 10, setIndex: 0 },
  );
});

test('adding a set does not disturb the existing ones', () => {
  const before = session();
  const after = withSetAdded(before, 0);
  assert.notEqual(after[0].sets, before[0].sets);
  assert.equal(after[0].sets[0], before[0].sets[0], 'existing sets keep identity');
  assert.equal(JSON.stringify(before[0].sets.length), '3', 'the input is unchanged');
});

test('removing a set renumbers the remainder', () => {
  const s = withSetRemoved(session(), 0, 1);
  assert.equal(s[0].sets.length, 2);
  assert.deepEqual(s[0].sets.map(x => x.setIndex), [0, 1]);
});

test('removing a set leaves the input untouched', () => {
  const before = session();
  withSetRemoved(before, 0, 1);
  assert.equal(before[0].sets.length, 3);
});

test('a restored set returns to its position with its values', () => {
  const before = withSetUpdated(session(), 0, 1, { weight: 77, reps: 9 });
  const removed = before[0].sets[1];
  const after = withSetRestored(withSetRemoved(before, 0, 1), 0, 1, removed);

  assert.equal(after[0].sets.length, 3);
  assert.equal(after[0].sets[1].weight, 77);
  assert.equal(after[0].sets[1].reps, 9);
  assert.deepEqual(after[0].sets.map(x => x.setIndex), [0, 1, 2]);
});

test('restoring beyond the end appends rather than throwing', () => {
  const after = withSetRestored(session(), 0, 99, set(0, 40, 10));
  assert.equal(after[0].sets.length, 4);
  assert.equal(after[0].sets[3].weight, 40);
  assert.deepEqual(after[0].sets.map(x => x.setIndex), [0, 1, 2, 3]);
});

test('a set edited after being restored keeps the edit', () => {
  // The whole round trip: delete, undo, then correct the weight.
  const before = session();
  const removed = before[0].sets[1];
  let s = withSetRemoved(before, 0, 1);
  s = withSetRestored(s, 0, 1, removed);
  s = withSetUpdated(s, 0, 1, { weight: 65 });
  assert.equal(s[0].sets[1].weight, 65);
});
