/** Replays the pre-rebuild scenario and compares every engine output with what the old code produced. */
process.env.TZ = 'Asia/Kolkata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the rebuilt engine reproduces the original engine', async (t) => {
  const { runScenario } = await import('./scenario.ts');
  const { useStore } = await import('../src/core/store.ts');
  const { WorkoutBuilderEngine } = await import('../src/core/WorkoutBuilderEngine.ts');
  const { getDatabase } = await import('../src/database/database.ts');
  const before = JSON.parse(readFileSync(new URL('./fixtures/baseline.json', import.meta.url), 'utf8'));
  const after = runScenario(useStore, WorkoutBuilderEngine, getDatabase);
  for (const key of Object.keys(before)) {
    await t.test(key, () => assert.deepEqual(after[key], before[key]));
  }
});
