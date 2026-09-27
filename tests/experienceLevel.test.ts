/**
 * Regression tests for experience-level filtering in the Smart Workout Builder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isAtOrBelowLevel } from '../src/core/experienceLevel.ts';
import { comprehensiveExercises } from '../src/database/catalog.ts';

test('a beginner is not offered advanced or expert movements', () => {
  assert.equal(isAtOrBelowLevel('Beginner', 'Beginner'), true);
  assert.equal(isAtOrBelowLevel('Intermediate', 'Beginner'), false);
  assert.equal(isAtOrBelowLevel('Advanced', 'Beginner'), false);
  assert.equal(isAtOrBelowLevel('Expert', 'Beginner'), false);
});

test('an expert can be offered anything', () => {
  for (const level of ['Beginner', 'Intermediate', 'Advanced', 'Expert']) {
    assert.equal(isAtOrBelowLevel(level, 'Expert'), true);
  }
});

test('an unknown or missing exercise level is treated as most accessible', () => {
  assert.equal(isAtOrBelowLevel(null, 'Beginner'), true);
  assert.equal(isAtOrBelowLevel(undefined, 'Beginner'), true);
  assert.equal(isAtOrBelowLevel('', 'Beginner'), true);
});

test('the catalog has enough beginner-suitable movements to fill a long session', () => {
  // A 90-minute workout asks for 8 exercises. If this pool were too small the
  // builder would silently fall back to harder movements for every beginner.
  const beginnerPool = comprehensiveExercises.filter(e => isAtOrBelowLevel(e.level, 'Beginner'));
  assert.ok(beginnerPool.length >= 8, `only ${beginnerPool.length} beginner-suitable exercises`);
});

test('every catalog level is a recognised value', () => {
  const valid = new Set(['Beginner', 'Intermediate', 'Advanced', 'Expert']);
  const bad = comprehensiveExercises.filter(e => !valid.has(e.level)).map(e => `${e.name}: ${e.level}`);
  assert.deepEqual(bad, []);
});
