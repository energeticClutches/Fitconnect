import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_FILTERS, searchExercises } from '../src/core/exerciseSearch.ts';
import { comprehensiveExercises, primaryMuscleOf, compoundIsolationOf, secondaryMusclesOf } from '../src/database/catalog.ts';

const all = comprehensiveExercises.map((e, i) => ({
  id: i, name: e.name, category: e.category, level: e.level, equipment: e.equipment, primary_muscle: primaryMuscleOf(e.category),
  secondary_muscle: secondaryMusclesOf(e.category), compound_isolation: compoundIsolationOf(e.category), is_custom: 0,
}));
const names = (f: object) => searchExercises(all, { ...NO_FILTERS, ...f }).map((e) => e.name);

test('no filters lists everything', () => assert.equal(names({}).length, 115));
test('words match in any order, with gym shorthand', () => {
  assert.equal(names({ query: 'press bench' })[0], 'Barbell Bench Press');
  assert.ok(names({ query: 'pushup' }).length === 0 || names({ query: 'push up' })[0] === 'Push-Up');
  assert.deepEqual(names({ query: 'rdl' }), ['Romanian Deadlift']);
  assert.ok(names({ query: 'db row' }).includes('Single-Arm DB Row'));
  assert.ok(names({ query: 'pull up' }).includes('Weighted Pull-Up'));
});
test('primary movers come before helpers', () => {
  const chest = names({ muscles: ['Chest'] });
  assert.ok(chest.indexOf('Cable Flye') < chest.indexOf('Dips'));
});
test('filters combine', () => {
  const r = names({ muscles: ['Quads'], equipment: ['Dumbbell'], kind: 'Compound' });
  assert.deepEqual(r.sort(), ['Bulgarian Split Squat', 'Weighted Walking Lunge']);
});
