/**
 * Regression tests for the Smart Workout Builder's exercise selection.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { movementPatternOf } from '../src/core/movementPattern.ts';
import { comprehensiveExercises, compoundIsolationOf } from '../src/database/catalog.ts';

test('distinct barbell movements do not collapse into one pattern', () => {
  // Regression: keying on the first word made every one of these "barbell", so the
  // generator could pick at most a single barbell lift per workout.
  const patterns = ['Barbell Bench Press', 'Barbell Row', 'Barbell Back Squat', 'Barbell Hip Thrust']
    .map(movementPatternOf);
  assert.equal(new Set(patterns).size, 4, `expected 4 distinct patterns, got ${patterns.join(' | ')}`);
});

test('genuine variants of the same lift still share a pattern', () => {
  assert.equal(movementPatternOf('Barbell Bench Press'), movementPatternOf('Competition Bench Press'));
  assert.equal(movementPatternOf('Close Grip Bench Press'), movementPatternOf('Barbell Bench Press'));
  assert.equal(movementPatternOf('Calf Raise'), movementPatternOf('Seated Calf Raise'));
});

test('different lifts that merely share a trailing noun stay distinct', () => {
  // "Back Squat" vs "Bar Squat" vs "Front Squat" are separate movements and should
  // all be selectable in one workout.
  const squats = ['Barbell Back Squat', 'Safety Bar Squat', 'Front Squat', 'Zercher Squat'].map(movementPatternOf);
  assert.equal(new Set(squats).size, 4);
});

test('single-word exercise names are handled', () => {
  assert.equal(movementPatternOf('Plank'), 'plank');
  assert.equal(movementPatternOf('Dips'), 'dips');
});

test('the catalog offers enough distinct patterns to fill the longest workout', () => {
  // A 90-minute session asks for 8 exercises; pattern dedup must not starve it.
  const compounds = comprehensiveExercises.filter(e => compoundIsolationOf(e.category) === 'Compound');
  const distinct = new Set(compounds.map(e => movementPatternOf(e.name)));
  assert.ok(distinct.size >= 8, `only ${distinct.size} distinct compound patterns available`);
});
