import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend, parseRepRange, workingWeightOf, judgeSession, defaultSteps } from '../src/core/progression.ts';
import type { PerformedSession } from '../src/core/progression.ts';

const DAY = 86400000;
const T0 = Date.UTC(2026, 0, 5, 12);
const kg = { unit: 'kgs', ...defaultSteps('kgs') };
const upper = { primaryMuscle: 'Chest' };
const lower = { primaryMuscle: 'Quads' };
/** [day, weight, reps[]] */
const log = (rows: [number, number, number[]][], targetReps: string | null = '8-12', targetSets = 3): PerformedSession[] =>
  rows.map(([d, weight, reps]) => ({ date: new Date(T0 + d * DAY).toISOString(), sets: reps.map((r) => ({ weight, reps: r })), targetReps, targetSets }));
const at = (d: number) => ({ now: T0 + d * DAY });

test('documented example: bench 60 kg succeeds twice, next is 62.5 kg', () => {
  const r = recommend(log([[0, 60, [5, 5, 5]], [3, 60, [5, 5, 5]]], '5'), upper, kg, at(5));
  assert.equal(r.action, 'increase');
  assert.equal(r.weightKg, 62.5);
  assert.equal(r.change, 2.5);
});

test('lower-body lifts go up 5 kg', () => {
  const r = recommend(log([[0, 100, [5, 5, 5]], [3, 100, [5, 5, 5]]], '5'), lower, kg, at(5));
  assert.equal(r.weightKg, 105);
});

test('one success is not enough', () => {
  const r = recommend(log([[0, 60, [12, 12, 12]]]), upper, kg, at(2));
  assert.equal(r.action, 'repeat');
  assert.equal(r.weightKg, 60);
});

test('landing inside the range repeats the weight and asks for one more rep', () => {
  const r = recommend(log([[0, 60, [10, 9, 9]], [3, 60, [10, 10, 9]]]), upper, kg, at(5));
  assert.equal(r.action, 'repeat');
  assert.equal(r.reps, 10);
});

test('two misses running hold the weight', () => {
  const r = recommend(log([[0, 60, [8, 7, 6]], [3, 60, [8, 7, 7]]]), upper, kg, at(5));
  assert.equal(r.action, 'hold');
  assert.equal(r.weightKg, 60);
});

test('a miss between two successes resets the count', () => {
  const r = recommend(log([[0, 60, [12, 12, 12]], [3, 60, [12, 9, 7]], [6, 60, [12, 12, 12]]]), upper, kg, at(8));
  assert.equal(r.action, 'repeat');
});

test('successes at different weights do not add up', () => {
  const r = recommend(log([[0, 57.5, [12, 12, 12]], [3, 60, [12, 12, 12]]]), upper, kg, at(5));
  assert.equal(r.action, 'repeat');
});

test('a session cut short neither passes nor fails', () => {
  assert.equal(judgeSession([12, 12], { low: 8, high: 12 }, 3), 'within');
  assert.equal(judgeSession([12, 12, 12], { low: 8, high: 12 }, 3), 'hit');
});

test('plateau notice after two weeks without progress, then a 10% deload', () => {
  const flat: [number, number, number[]][] = [[0, 60, [9, 9, 9]], [5, 60, [9, 8, 8]], [10, 60, [9, 9, 8]], [15, 60, [9, 9, 9]]];
  const notice = recommend(log(flat), upper, kg, at(16));
  assert.equal(notice.plateau, true);
  assert.equal(notice.action, 'repeat');
  const confirmed = recommend(log([...flat, [18, 60, [9, 9, 9]]]), upper, kg, at(19));
  assert.equal(confirmed.action, 'deload');
  assert.equal(confirmed.weightKg, 54);
});

test('no plateau while the estimate is still improving, or inside two weeks', () => {
  assert.equal(recommend(log([[0, 60, [8, 8, 8]], [6, 60, [9, 8, 8]], [12, 60, [10, 9, 8]], [18, 60, [11, 9, 9]]]), upper, kg, at(19)).plateau, false);
  assert.equal(recommend(log([[0, 60, [9, 9, 9]], [3, 60, [9, 9, 9]], [6, 60, [9, 9, 9]], [9, 60, [9, 9, 9]]]), upper, kg, at(10)).plateau, false);
});

test('deload lasts a week, then returns to the old weight with a clean slate', () => {
  const base: [number, number, number[]][] = [[0, 60, [9, 9, 9]], [5, 60, [9, 8, 8]], [10, 60, [9, 9, 8]], [15, 60, [9, 9, 9]], [18, 60, [9, 9, 9]], [21, 54, [8, 8, 8]]];
  const during = recommend(log(base), upper, kg, at(23));
  assert.equal(during.action, 'deload');
  assert.equal(during.weightKg, 54);
  const after = recommend(log(base), upper, kg, at(29));
  assert.equal(after.action, 'resume');
  assert.equal(after.weightKg, 60);
  const back = recommend(log([...base, [29, 60, [9, 9, 9]]]), upper, kg, at(31));
  assert.equal(back.plateau, false);
  assert.equal(back.action, 'repeat');
});

test('ignoring a deload keeps recommending it', () => {
  const r = recommend(log([[0, 60, [9, 9, 9]], [5, 60, [9, 8, 8]], [10, 60, [9, 9, 8]], [15, 60, [9, 9, 9]], [18, 60, [9, 9, 9]], [21, 60, [9, 9, 9]]]), upper, kg, at(22));
  assert.equal(r.action, 'deload');
});

test('four weeks away starts 10% lighter', () => {
  const r = recommend(log([[0, 100, [5, 5, 5]], [3, 100, [5, 5, 5]]], '5'), lower, kg, at(35));
  assert.equal(r.action, 'ease_in');
  assert.equal(r.weightKg, 90);
});

test('no history means no invented number', () => {
  const r = recommend([], upper, kg, { prescribed: '8-12' });
  assert.equal(r.action, 'baseline');
  assert.equal(r.weightKg, null);
});

test('without a target, matching your own last session twice earns the increase', () => {
  const r = recommend(log([[0, 60, [8, 8, 8]], [3, 60, [8, 8, 8]]], null), upper, kg, at(5));
  assert.equal(r.action, 'increase');
  const short = recommend(log([[0, 60, [8, 8, 8]], [3, 60, [8, 8, 6]]], null), upper, kg, at(5));
  assert.equal(short.action, 'repeat');
});

test('unloaded movements progress by reps, holds by seconds', () => {
  const r = recommend(log([[0, 0, [12, 12, 12]], [3, 0, [12, 12, 12]]]), upper, kg, at(5));
  assert.equal(r.action, 'increase');
  assert.equal(r.weightKg, 0);
  assert.equal(r.reps, 13);
  const hold = recommend(log([[0, 0, [60, 60, 60]], [3, 0, [60, 60, 60]]], '30-60'), { primaryMuscle: 'Core', timed: true }, kg, at(5));
  assert.equal(hold.reps, 65);
  assert.match(hold.headline, /seconds/);
});

test('pounds step by whole gym increments and survive the round trip', () => {
  const lb = { unit: 'lbs', ...defaultSteps('lbs') };
  const w = 135 * 0.453592;
  const r = recommend(log([[0, w, [5, 5, 5]], [3, w, [5, 5, 5]]], '5'), upper, lb, at(5));
  assert.equal(r.change, 5);
  assert.match(r.headline, /140 lb/);
  assert.match(r.reason, /135 lb/);
});

test('ramping sets are judged at the working weight only', () => {
  const s: PerformedSession[] = [0, 3].map((d) => ({
    date: new Date(T0 + d * DAY).toISOString(), targetReps: '5', targetSets: 3,
    sets: [{ weight: 60, reps: 5 }, { weight: 60, reps: 5 }, { weight: 60, reps: 5 }, { weight: 70, reps: 2 }],
  }));
  assert.equal(recommend(s, upper, kg, at(5)).weightKg, 62.5);
  assert.equal(workingWeightOf(s[0].sets), 60);
});

test('history is never modified', () => {
  const h = log([[0, 60, [5, 5, 5]], [3, 60, [5, 5, 5]]], '5');
  const copy = structuredClone(h);
  recommend(h, upper, kg, at(5));
  assert.deepEqual(h, copy);
});

test('rep ranges parse', () => {
  assert.deepEqual(parseRepRange('8-12'), { low: 8, high: 12 });
  assert.deepEqual(parseRepRange('5'), { low: 5, high: 5 });
  assert.equal(parseRepRange(''), null);
});

test('building reps after an increase is progress, even while the estimate is still lower', () => {
  // 40 x 15 estimates 60 kg; 42.5 x 13 only just passes it, four sessions and 28 days later.
  const climb = log([[0, 40, [15, 15, 15]], [4, 40, [15, 15, 15]], [11, 42.5, [10, 10, 10]], [18, 42.5, [11, 11, 11]], [25, 42.5, [12, 12, 12]], [28, 42.5, [12, 12, 13]]], '10-15');
  const r = recommend(climb, upper, kg, at(30));
  assert.equal(r.action, 'repeat');
  assert.equal(r.plateau, false);
  assert.equal(r.reps, 13);
});

test('a lifter who completes everything asked of them is never told to deload', () => {
  const history: PerformedSession[] = [];
  let next = { weight: 40, reps: 10 };
  for (let i = 0; i < 60; i++) {
    history.push(...log([[i * 4, next.weight, [next.reps, next.reps, next.reps]]], '10-15'));
    const r = recommend(history, upper, kg, { ...at(i * 4 + 1), prescribed: '10-15' });
    assert.ok(r.action === 'repeat' || r.action === 'increase', `session ${i}: ${r.action}`);
    next = { weight: r.weightKg!, reps: r.reps };
  }
  assert.ok(next.weight >= 55);
});

test('a lift trained in two rep ranges progresses in each of them', () => {
  const history: PerformedSession[] = [];
  const top = new Map<string, number>();
  for (let i = 0; i < 40; i++) {
    const range = i % 2 ? '8-12' : '6-10';
    const r = history.length ? recommend(history, upper, kg, { ...at(i * 3.5), prescribed: range }) : { action: 'repeat', weightKg: 40, reps: 6 };
    assert.ok(r.action === 'repeat' || r.action === 'increase', `session ${i}: ${r.action}`);
    top.set(range, r.weightKg!);
    history.push(...log([[i * 3.5, r.weightKg!, [r.reps, r.reps, r.reps]]], range));
  }
  assert.ok(top.get('6-10')! >= 47.5 && top.get('8-12')! >= 45);
});
