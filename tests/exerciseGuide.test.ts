import test from 'node:test';
import assert from 'node:assert/strict';
import { guideFor } from '../src/core/exerciseGuide.ts';
import { comprehensiveExercises } from '../src/database/catalog.ts';

test('all 115 exercises have instructions', () => {
  const missing = comprehensiveExercises.filter((e) => !guideFor(e.name)).map((e) => e.name);
  assert.deepEqual(missing, []);
});
