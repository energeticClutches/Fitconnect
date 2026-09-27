/**
 * Regression tests for equipment availability in the Smart Workout Builder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesEquipment, EQUIPMENT_OPTIONS } from '../src/core/equipmentFilter.ts';
import { comprehensiveExercises } from '../src/database/catalog.ts';

test('Full Gym makes everything available', () => {
  for (const ex of comprehensiveExercises) {
    assert.equal(matchesEquipment(ex.equipment, ['Full Gym']), true, ex.name);
  }
});

test('bodyweight exercises are always available, whatever the user selected', () => {
  assert.equal(matchesEquipment('Bodyweight', ['Barbell']), true);
  assert.equal(matchesEquipment('Bodyweight', []), true);
});

test('a bodyweight-only user is never offered strongman implements', () => {
  // Regression: 'Other' was unconditionally included alongside 'Bodyweight', so a
  // user with no equipment could be handed a Tire Flip or an Atlas Stone Lift.
  const strongman = ['Atlas Stone Lift', 'Tire Flip', 'Yoke Walk', 'Log Press'];
  for (const name of strongman) {
    const ex = comprehensiveExercises.find(e => e.name === name);
    assert.ok(ex, `${name} missing from catalog`);
    assert.equal(ex!.equipment, 'Other');
    assert.equal(
      matchesEquipment(ex!.equipment, ['Bodyweight']),
      false,
      `${name} should not be offered to a bodyweight-only user`
    );
  }
});

test("'Other' is available when the user opts into it", () => {
  assert.equal(matchesEquipment('Other', ['Other']), true);
  assert.equal(matchesEquipment('Other', ['Bodyweight', 'Other']), true);
});

test('selecting one category does not leak in another', () => {
  assert.equal(matchesEquipment('Barbell', ['Dumbbell']), false);
  assert.equal(matchesEquipment('Cable', ['Machine']), false);
  assert.equal(matchesEquipment('Kettlebell', ['Kettlebell']), true);
});

test('every equipment value in the catalog is selectable in the builder', () => {
  // Otherwise an exercise is unreachable for anyone not choosing "Full Gym".
  const selectable = new Set(EQUIPMENT_OPTIONS);
  const unreachable = [
    ...new Set(comprehensiveExercises.map(e => e.equipment)),
  ].filter(eq => !selectable.has(eq));
  assert.deepEqual(unreachable, []);
});

test('the bodyweight-only pool is still large enough to build a full session', () => {
  // A 90-minute workout asks for 8 exercises; removing the 'Other' catch-all must not
  // starve the generator for a user with no equipment.
  const pool = comprehensiveExercises.filter(e => matchesEquipment(e.equipment, ['Bodyweight']));
  assert.ok(pool.length >= 8, `only ${pool.length} exercises available bodyweight-only`);
});

test('null or unknown equipment is not silently offered', () => {
  assert.equal(matchesEquipment(null, ['Bodyweight']), false);
  assert.equal(matchesEquipment(undefined, ['Barbell']), false);
  assert.equal(matchesEquipment(null, ['Full Gym']), true);
});
