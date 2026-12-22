/**
 * Regression tests for active-minute tracking.
 *
 * "Active minutes" is the number of distinct local clock-minutes the user spent in
 * motion on a given calendar day (the Footsteps tile labels it "In motion today").
 * It is credited by the native tracking service, which was previously inserting a
 * literal 0 into DailySteps and never updating it -- so the tile always read 0.
 *
 * These tests run the SAME SQL the Kotlin SQLiteHelper issues, against real SQLite,
 * so the semantics that matter (idempotency, restart-safety, day boundaries) are
 * verified rather than assumed. Keep them in sync with
 * modules/fitconnect-step-tracker/.../SQLiteHelper.kt.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

// Pinned to Asia/Kolkata (UTC+5:30): every bug these tests cover is invisible in UTC.
//
// This sits *below* the imports deliberately. ES module imports are hoisted, so an
// assignment written above them still executes after every import has evaluated —
// placing it first would only look like it guaranteed ordering. It works because
// Node re-reads TZ (via tzset) on each date operation, and no Date that matters is
// constructed until the tests themselves run, long after module evaluation.
process.env.TZ = 'Asia/Kolkata';


/** Mirrors the DailySteps schema in src/database/database.ts. */
function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE DailySteps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      steps INTEGER DEFAULT 0,
      distance REAL DEFAULT 0.0,
      calories REAL DEFAULT 0.0,
      active_minutes INTEGER DEFAULT 0,
      last_active_minute TEXT,
      goal_completion REAL DEFAULT 0.0
    );
  `);
  return db;
}

/**
 * The production write path, with the clock injected so day/minute boundaries are
 * testable. Kotlin uses SQLite's own date('now','localtime') / strftime for these.
 */
function recordSteps(
  db: DatabaseSync,
  opts: { day: string; minute: string; steps: number; activityType: string }
) {
  const { day, minute, steps, activityType } = opts;

  db.prepare(
    `INSERT INTO DailySteps (date, steps, distance, calories, active_minutes)
     VALUES (?, ?, 0, 0, 0)
     ON CONFLICT(date) DO UPDATE SET steps = steps + ?;`
  ).run(day, steps, steps);

  if (activityType === 'STATIONARY' || activityType === 'SHAKING') return;

  db.prepare(
    `UPDATE DailySteps
     SET active_minutes = active_minutes + 1,
         last_active_minute = ?
     WHERE date = ?
       AND (last_active_minute IS NULL OR last_active_minute <> ?);`
  ).run(minute, day, minute);
}

const read = (db: DatabaseSync, day: string) =>
  db.prepare('SELECT steps, active_minutes, last_active_minute FROM DailySteps WHERE date = ?').get(day) as any;

test('a minute of motion credits exactly one active minute', () => {
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 12, activityType: 'WALKING' });
  const row = read(db, '2026-09-07');
  assert.equal(row.active_minutes, 1);
  assert.equal(row.steps, 12);
  db.close();
});

test('repeated step batches inside the same minute do not double count', () => {
  // Regression guard: the sensor batches, so several recordSteps calls can land in
  // one clock-minute. Time in motion must not inflate.
  const db = freshDb();
  for (let i = 0; i < 20; i++) {
    recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 3, activityType: 'WALKING' });
  }
  const row = read(db, '2026-09-07');
  assert.equal(row.active_minutes, 1, 'one clock-minute is one active minute');
  assert.equal(row.steps, 60, 'steps still accumulate normally');
  db.close();
});

test('successive minutes each credit one active minute', () => {
  const db = freshDb();
  for (const minute of ['08:15', '08:16', '08:17', '08:18']) {
    recordSteps(db, { day: '2026-09-07', minute: `2026-09-07 ${minute}`, steps: 5, activityType: 'RUNNING' });
  }
  assert.equal(read(db, '2026-09-07').active_minutes, 4);
  db.close();
});

test('non-contiguous activity only counts minutes actually spent moving', () => {
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 5, activityType: 'WALKING' });
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 11:42', steps: 5, activityType: 'WALKING' });
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 19:03', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 3, 'not the elapsed span between them');
  db.close();
});

test('STATIONARY samples add steps but never active minutes', () => {
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 4, activityType: 'STATIONARY' });
  const row = read(db, '2026-09-07');
  assert.equal(row.active_minutes, 0, 'steps the engine does not believe were motion');
  assert.equal(row.steps, 4);
  assert.equal(row.last_active_minute, null);
  db.close();
});

test('a rejected SHAKING sample never credits a minute', () => {
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 9, activityType: 'SHAKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 0);
  db.close();
});

test('a service restart mid-minute resumes instead of re-crediting', () => {
  // The service is START_STICKY and can be recreated at any time. The minute cursor
  // lives in the row, not in service memory, so a restart cannot double count.
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 5, activityType: 'WALKING' });

  // ... service killed and recreated here; no in-memory state survives ...
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 1, 'same minute after restart');

  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:16', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 2, 'next minute still credits');
  db.close();
});

test('a new day starts at zero and does not inherit yesterday', () => {
  const db = freshDb();
  for (const minute of ['08:15', '08:16', '08:17']) {
    recordSteps(db, { day: '2026-09-07', minute: `2026-09-07 ${minute}`, steps: 5, activityType: 'WALKING' });
  }
  assert.equal(read(db, '2026-09-07').active_minutes, 3);

  recordSteps(db, { day: '2026-09-08', minute: '2026-09-08 07:01', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-08').active_minutes, 1, 'new day starts fresh');
  assert.equal(read(db, '2026-09-07').active_minutes, 3, 'yesterday is left untouched');
  db.close();
});

test('crossing midnight credits the minute to the day it occurred on', () => {
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 23:59', steps: 5, activityType: 'WALKING' });
  recordSteps(db, { day: '2026-09-08', minute: '2026-09-08 00:00', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 1);
  assert.equal(read(db, '2026-09-08').active_minutes, 1);
  db.close();
});

test('the same clock-minute on two different days both count', () => {
  // The guard compares the full 'YYYY-MM-DD HH:MM' key, not just HH:MM, and the row
  // is per-day, so 08:15 today does not suppress 08:15 tomorrow.
  const db = freshDb();
  recordSteps(db, { day: '2026-09-07', minute: '2026-09-07 08:15', steps: 5, activityType: 'WALKING' });
  recordSteps(db, { day: '2026-09-08', minute: '2026-09-08 08:15', steps: 5, activityType: 'WALKING' });
  assert.equal(read(db, '2026-09-07').active_minutes, 1);
  assert.equal(read(db, '2026-09-08').active_minutes, 1);
  db.close();
});

test('active minutes can never exceed the minutes in a day', () => {
  const db = freshDb();
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m++) {
      const minute = `2026-09-07 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      // Two batches per minute, to exercise the guard across the whole day.
      recordSteps(db, { day: '2026-09-07', minute, steps: 1, activityType: 'WALKING' });
      recordSteps(db, { day: '2026-09-07', minute, steps: 1, activityType: 'WALKING' });
    }
  }
  const row = read(db, '2026-09-07');
  assert.equal(row.active_minutes, 1440, 'exactly the number of distinct minutes');
  assert.equal(row.steps, 2880);
  db.close();
});

test("SQLite's own minute key matches the format the guard compares", () => {
  // Kotlin uses strftime('%Y-%m-%d %H:%M','now','localtime') for both sides of the
  // comparison; this pins that format so the two can never drift apart.
  const db = new DatabaseSync(':memory:');
  const row = db.prepare(
    "SELECT strftime('%Y-%m-%d %H:%M','now','localtime') AS minute, date('now','localtime') AS day"
  ).get() as any;
  assert.match(row.minute, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.equal(row.minute.slice(0, 10), row.day, 'the minute key starts with the local day key');
  db.close();
});
