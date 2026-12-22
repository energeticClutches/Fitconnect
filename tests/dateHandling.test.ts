/**
 * Regression tests for FitConnect's local-calendar date handling.
 *
 * These cover the contract the Zustand store depends on when it maps stored UTC
 * instants onto the local calendar days the UI renders. They run on Node's
 * built-in test runner and node:sqlite (same SQLite date semantics as
 * expo-sqlite), so no new dependencies are required:
 *
 *   npm test
 *
 * The suite pins itself to Asia/Kolkata (UTC+5:30) below, because every bug
 * covered here is invisible in UTC.
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { toLocalDateStr, todayLocalStr, parseLocalDateStr, addDaysToDateStr } from '../src/utils/dateUtils.ts';

// Pinned to Asia/Kolkata (UTC+5:30): every bug these tests cover is invisible in UTC.
//
// This sits *below* the imports deliberately. ES module imports are hoisted, so an
// assignment written above them still executes after every import has evaluated —
// placing it first would only look like it guaranteed ordering. It works because
// Node re-reads TZ (via tzset) on each date operation, and no Date that matters is
// constructed until the tests themselves run, long after module evaluation.
process.env.TZ = 'Asia/Kolkata';


const OFFSET_MIN = new Date().getTimezoneOffset();

function seedDb(timestamps: string[]) {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE WorkoutSession (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    intensity_rating INTEGER DEFAULT 0,
    completed_at DATETIME
  );`);
  const ins = db.prepare('INSERT INTO WorkoutSession (user_id, intensity_rating, completed_at) VALUES (1, 8, ?)');
  timestamps.forEach(t => ins.run(t));
  return db;
}

// The range query as the store now issues it.
function queryRange(db: DatabaseSync, startStr: string, endStr: string) {
  return db.prepare(`
    SELECT date(completed_at, 'localtime') AS c_date
    FROM WorkoutSession
    WHERE user_id = 1
      AND completed_at IS NOT NULL
      AND date(completed_at, 'localtime') BETWEEN ? AND ?
  `).all(startStr, endStr) as { c_date: string }[];
}

test('environment is pinned to a positive UTC offset so the bugs are observable', () => {
  assert.equal(OFFSET_MIN, -330, 'expected Asia/Kolkata (UTC+5:30); process.env.TZ pin did not take effect');
});

test('toLocalDateStr returns the local calendar day, not the UTC day', () => {
  // 2026-09-06T20:30:00Z is 2026-09-07 02:00 local in UTC+5:30.
  const d = new Date('2026-09-06T20:30:00.000Z');
  assert.equal(toLocalDateStr(d), '2026-09-07');
  assert.equal(d.toISOString().split('T')[0], '2026-09-06', 'toISOString is the trap being guarded against');
});

test('parseLocalDateStr round-trips a calendar key without drifting a day', () => {
  for (const key of ['2026-01-01', '2026-03-29', '2026-09-07', '2026-12-31']) {
    assert.equal(toLocalDateStr(parseLocalDateStr(key)), key);
  }
});

test('addDaysToDateStr crosses month and year boundaries correctly', () => {
  assert.equal(addDaysToDateStr('2026-01-31', 1), '2026-02-01');
  assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDateStr('2026-03-01', -1), '2026-02-28');
});

test('a workout on the final day of the range is included (was silently dropped)', () => {
  // Regression: comparing the raw ISO string against 'YYYY-MM-DD 23:59:59' is
  // lexicographically wrong -- the 'T' separator sorts above the bound's space.
  const db = seedDb(['2026-09-07T09:00:00.000Z']);

  const broken = db.prepare(
    "SELECT count(*) n FROM WorkoutSession WHERE completed_at >= ? AND completed_at <= ?"
  ).get('2026-08-09 00:00:00', '2026-09-07 23:59:59') as { n: number };
  assert.equal(broken.n, 0, 'demonstrates the original defect');

  assert.equal(queryRange(db, '2026-08-09', '2026-09-07').length, 1, 'fixed query includes the end day');
  db.close();
});

test('an after-midnight local workout is filed under the local day, not the UTC day', () => {
  // 02:00 local on Sep 7 == 20:30Z on Sep 6.
  const db = seedDb(['2026-09-06T20:30:00.000Z']);

  const utcDay = db.prepare('SELECT date(completed_at) d FROM WorkoutSession').get() as { d: string };
  assert.equal(utcDay.d, '2026-09-06', 'demonstrates the original defect');

  const rows = queryRange(db, '2026-09-07', '2026-09-07');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].c_date, '2026-09-07', 'bucketed under the local calendar day the user saw');
  db.close();
});

test('a workout just before local midnight does not leak into the next day', () => {
  // 23:30 local on Sep 7 == 18:00Z on Sep 7.
  const db = seedDb(['2026-09-07T18:00:00.000Z']);
  assert.equal(queryRange(db, '2026-09-07', '2026-09-07').length, 1);
  assert.equal(queryRange(db, '2026-09-08', '2026-09-08').length, 0);
  db.close();
});

test('month boundaries use local days, so the 1st and last of the month are included', () => {
  const db = seedDb([
    '2026-08-31T20:30:00.000Z', // Sep 1 02:00 local -> inside September
    '2026-09-30T17:00:00.000Z', // Sep 30 22:30 local -> inside September
    '2026-09-30T20:30:00.000Z', // Oct 1 02:00 local -> OUTSIDE September
  ]);
  const first = toLocalDateStr(new Date(2026, 8, 1));
  const last = toLocalDateStr(new Date(2026, 9, 0));
  assert.equal(first, '2026-09-01');
  assert.equal(last, '2026-09-30');
  assert.equal(queryRange(db, first, last).length, 2);
  db.close();
});

test('todayLocalStr agrees with SQLite\'s local day', () => {
  const db = new DatabaseSync(':memory:');
  const row = db.prepare("SELECT date('now','localtime') d").get() as { d: string };
  assert.equal(todayLocalStr(), row.d);
  db.close();
});
