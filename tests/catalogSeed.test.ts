/**
 * Regression tests for the seeded exercise catalog and starter templates.
 *
 * The starter templates shipped empty because their exercise names had drifted
 * from the catalog ('Pullups' vs 'Pull-Up', an 'Overhead Press' that never
 * existed). Every lookup returned null, the inserts were skipped, and tapping
 * "Push Day" started a workout with no exercises. These tests pin the two halves
 * together so the same drift fails loudly.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comprehensiveExercises,
  TEMPLATE_SEEDS,
  primaryMuscleOf,
  compoundIsolationOf,
} from '../src/database/catalog.ts';

const catalogNames = new Set(comprehensiveExercises.map(e => e.name));

test('every starter template references exercises that exist in the catalog', () => {
  const missing: string[] = [];
  for (const template of TEMPLATE_SEEDS) {
    for (const name of template.exercises) {
      if (!catalogNames.has(name)) missing.push(`${template.name} -> "${name}"`);
    }
  }
  assert.deepEqual(missing, [], 'template exercise names must match the catalog exactly');
});

test('every starter template ships with at least two exercises', () => {
  for (const template of TEMPLATE_SEEDS) {
    assert.ok(
      template.exercises.length >= 2,
      `${template.name} would start a near-empty workout`
    );
  }
});

test('catalog exercise names are unique (the column is UNIQUE)', () => {
  assert.equal(catalogNames.size, comprehensiveExercises.length);
});

test('every catalog entry carries the fields the UI and builder read', () => {
  for (const ex of comprehensiveExercises) {
    assert.ok(ex.name && ex.category && ex.icon_name && ex.level && ex.equipment, `incomplete entry: ${ex.name}`);
    // MaterialIcons names are kebab-case; underscores render as a missing glyph.
    assert.ok(!ex.icon_name.includes('_'), `icon_name must be kebab-case: ${ex.name}`);
  }
});

test('every equipment value is one the generator can filter on', () => {
  // The builder keeps only exercises whose equipment the user selected, plus the two
  // always-available catch-alls. A value outside this set would make an exercise
  // unreachable for anyone not choosing "Full Gym".
  const selectable = new Set(['Bodyweight', 'Dumbbell', 'Barbell', 'Machine', 'Cable', 'Bands', 'Kettlebell', 'Olympic', 'Other']);
  const bad = comprehensiveExercises
    .filter(e => !selectable.has(e.equipment))
    .map(e => `${e.name}: ${e.equipment}`);
  assert.deepEqual(bad, []);
});

test('weighted bodyweight variants are classified consistently', () => {
  // Regression: 'Weighted Pull-Up' was labelled 'Barbell', which is not how the lift
  // is loaded (dip belt / dumbbell) and is inconsistent with its sibling
  // 'Weighted Dips'. Because equipment drives the generator's availability filter,
  // that mislabel offered it to barbell-only users who may have no pull-up bar, and
  // withheld it from bodyweight users who could do it.
  const weightedVariants = ['Weighted Pull-Up', 'Weighted Dips'];
  for (const name of weightedVariants) {
    const ex = comprehensiveExercises.find(e => e.name === name);
    assert.ok(ex, `${name} missing from catalog`);
    assert.equal(ex!.equipment, 'Other', `${name} should use the catalog's weighted-variant classification`);
  }
});

test('unweighted pull-up variants remain bodyweight', () => {
  for (const name of ['Pull-Up', 'Chin-Up', 'One-Arm Pull-Up']) {
    const ex = comprehensiveExercises.find(e => e.name === name);
    assert.ok(ex, `${name} missing from catalog`);
    assert.equal(ex!.equipment, 'Bodyweight');
  }
});

test('muscle derivation splits multi-muscle categories into compound lifts', () => {
  assert.equal(primaryMuscleOf('Chest, Triceps, Shoulders'), 'Chest');
  assert.equal(compoundIsolationOf('Chest, Triceps, Shoulders'), 'Compound');
  assert.equal(primaryMuscleOf('Biceps'), 'Biceps');
  assert.equal(compoundIsolationOf('Biceps'), 'Isolation');
});

test('the builder has a usable pool of compound lifts to prioritise', () => {
  // Regression: primary_muscle/compound_isolation were never populated, so every
  // row defaulted to ('', 'Isolation') and the engine's compound-first pass had
  // an empty pool.
  const compounds = comprehensiveExercises.filter(e => compoundIsolationOf(e.category) === 'Compound');
  const isolations = comprehensiveExercises.filter(e => compoundIsolationOf(e.category) === 'Isolation');
  assert.ok(compounds.length >= 20, `expected a healthy compound pool, got ${compounds.length}`);
  assert.ok(isolations.length >= 10, `expected a healthy isolation pool, got ${isolations.length}`);
});

test('every catalog entry yields a non-empty primary muscle', () => {
  for (const ex of comprehensiveExercises) {
    assert.ok(primaryMuscleOf(ex.category).length > 0, `no primary muscle derived for ${ex.name}`);
  }
});
