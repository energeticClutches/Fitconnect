/**
 * Regression tests for single-profile registration.
 *
 * Found by running the app: reaching the auth screen while a profile already
 * existed inserted a SECOND User row. Every session, personal record and setting
 * still belonged to the first row, so the app presented an empty history and the
 * user's data looked lost. These run the same SQL the store issues, against real
 * SQLite, so the semantics that matter are verified rather than assumed.
 *
 * Keep in sync with `registerUser` and `bootstrap` in src/core/store.ts.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE User (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      avatar_uri TEXT,
      weight_unit TEXT DEFAULT 'kgs',
      biometric_enabled INTEGER DEFAULT 0,
      pin_code TEXT,
      scheduled_workout_days TEXT DEFAULT '1,3,5',
      rest_timer_seconds INTEGER DEFAULT 60,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE WorkoutSession (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL
    );
  `);
  return db;
}

/** Mirrors the existence check registerUser performs. */
const existingProfile = (db: DatabaseSync) =>
  db.prepare('SELECT * FROM User ORDER BY id ASC LIMIT 1;').get() as any;

/** Mirrors registerUser: adopt when a profile exists, otherwise insert. */
function registerUser(db: DatabaseSync, username: string, avatarUri: string | null) {
  const existing = existingProfile(db);
  if (existing) {
    db.prepare('UPDATE User SET username = ?, avatar_uri = ? WHERE id = ?;').run(
      username || existing.username || 'User',
      avatarUri ?? existing.avatar_uri ?? '',
      existing.id,
    );
    return existing.id as number;
  }
  const res = db
    .prepare('INSERT INTO User (username, avatar_uri, weight_unit, biometric_enabled) VALUES (?, ?, \'kgs\', 0);')
    .run(username || 'User', avatarUri || '');
  return Number(res.lastInsertRowid);
}

const userCount = (db: DatabaseSync) =>
  (db.prepare('SELECT COUNT(*) AS n FROM User;').get() as any).n;

test('registering on an empty database creates the profile', () => {
  const db = freshDb();
  const id = registerUser(db, 'Alex', null);
  assert.equal(userCount(db), 1);
  assert.equal(id, 1);
});

test('registering again never creates a second profile', () => {
  const db = freshDb();
  registerUser(db, 'Alex', null);
  registerUser(db, 'Alex', null);
  registerUser(db, 'Alex', null);
  assert.equal(userCount(db), 1);
});

test('re-registering adopts the existing id, so history stays attached', () => {
  const db = freshDb();
  const first = registerUser(db, 'Alex', null);
  db.prepare('INSERT INTO WorkoutSession (user_id) VALUES (?);').run(first);
  db.prepare('INSERT INTO WorkoutSession (user_id) VALUES (?);').run(first);

  const second = registerUser(db, 'Alex', null);
  assert.equal(second, first);

  const owned = (
    db.prepare('SELECT COUNT(*) AS n FROM WorkoutSession WHERE user_id = ?;').get(second) as any
  ).n;
  assert.equal(owned, 2, 'sessions must still belong to the adopted profile');
});

test('re-registering with a new name renames rather than duplicating', () => {
  const db = freshDb();
  registerUser(db, 'Alex', null);
  registerUser(db, 'Sam', null);
  assert.equal(userCount(db), 1);
  assert.equal(existingProfile(db).username, 'Sam');
});

test('adopting preserves settings the user had configured', () => {
  const db = freshDb();
  const id = registerUser(db, 'Alex', null);
  db.prepare(
    "UPDATE User SET weight_unit = 'lbs', rest_timer_seconds = 90, scheduled_workout_days = '2,4' WHERE id = ?;",
  ).run(id);

  registerUser(db, 'Alex', null);

  const row = existingProfile(db);
  assert.equal(row.weight_unit, 'lbs');
  assert.equal(row.rest_timer_seconds, 90);
  assert.equal(row.scheduled_workout_days, '2,4');
});

test('bootstrap adopts the lowest id, not an arbitrary row', () => {
  const db = freshDb();
  // Simulate a database already carrying a stray duplicate from the old bug.
  db.prepare("INSERT INTO User (id, username) VALUES (1, 'Original');").run();
  db.prepare("INSERT INTO User (id, username) VALUES (2, 'Duplicate');").run();

  const adopted = existingProfile(db);
  assert.equal(adopted.id, 1);
  assert.equal(adopted.username, 'Original');
});

test('an empty username falls back rather than blanking the profile', () => {
  const db = freshDb();
  registerUser(db, 'Alex', null);
  registerUser(db, '', null);
  assert.equal(existingProfile(db).username, 'Alex');
});
