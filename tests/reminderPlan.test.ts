import test from 'node:test';
import assert from 'node:assert/strict';
import { planReminders } from '../src/core/reminderPlan.ts';
import { parseLocalDateStr } from '../src/utils/dateUtils.ts';

const at = (h: number) => { const d = parseLocalDateStr('2026-12-21'); d.setHours(h, 0, 0, 0); return d; }; // a Monday
const base = {
  now: at(9), today: '2026-12-21', isScheduled: (d: string) => [1, 3, 5].includes(parseLocalDateStr(d).getDay()),
  sessionOn: (d: string) => (d === '2026-12-21' ? 'Upper A' : null), trainedToday: false, streak: 6, workout: { on: true, at: 18 * 60 }, streakOn: true,
};

test('reminds on training days for two weeks, and once tonight about the streak', () => {
  const r = planReminders(base);
  assert.equal(r.filter((x) => x.id.includes('workout')).length, 6);
  assert.equal(r.filter((x) => x.id.includes('streak')).length, 1);
  assert.equal(r[0].title, 'Upper A today');
  assert.equal(r[0].at.getHours(), 18);
});
test('says nothing about a day that is already done, or a time that has passed', () => {
  assert.ok(planReminders({ ...base, trainedToday: true }).every((x) => !x.id.includes('2026-12-21')));
  assert.ok(planReminders({ ...base, now: at(19) }).every((x) => x.id !== 'fitconnect-reminder-workout-2026-12-21'));
});
test('no streak, no streak reminder; both off, nothing', () => {
  assert.ok(planReminders({ ...base, streak: 0 }).every((x) => !x.id.includes('streak')));
  assert.equal(planReminders({ ...base, streakOn: false, workout: { on: false, at: 0 } }).length, 0);
});
