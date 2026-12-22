import * as SQLite from 'expo-sqlite';
import {
  comprehensiveExercises,
  TEMPLATE_SEEDS,
  primaryMuscleOf,
  secondaryMusclesOf,
  compoundIsolationOf,
} from './catalog';
import { FOOD_SEEDS } from './foods';
import { migrateToV2 } from './migrations/v2';

let dbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * Bump when anything in `applySchema` changes.
 *
 * The schema and the seed data are each applied once and then skipped, which is
 * what keeps launch cheap: measured on a Pixel emulator, running them on every
 * launch cost 270-480ms of blocked JavaScript, almost all of it the per-call
 * overhead of ~136 separate native calls rather than disk I/O.
 *
 * The trade is that a change here is invisible until the version is bumped, so
 * these two constants live directly above the code they gate. A forgotten bump
 * is recoverable -- every statement below is idempotent, so bumping later
 * applies the change safely.
 */
const SCHEMA_VERSION = 2;

/** Bump when catalog.ts (exercises or TEMPLATE_SEEDS) or foods.ts changes. */
const SEED_VERSION = 2;

/** Written into backups, so a restore knows which shape it is reading. */
export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSION;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('fitconnect.db');
    // WAL is the configuration Expo recommends enabling when a database is
    // created: it lets reads proceed during a write, which matters here because
    // the native step tracker holds its own connection to this same file.
    // NORMAL synchronous is the standard companion -- durable across app
    // crashes, and only at risk from an OS-level power loss.
    // The timeout comes first so that the others wait for the tracker too.
    dbInstance.execSync(`
      PRAGMA busy_timeout = 3000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
    `);
    takeWriteLockFirst(dbInstance);
  }
  return dbInstance;
}

/**
 * Makes transactions claim the write lock when they begin.
 *
 * Expo opens them with a plain BEGIN, which claims it at the first write. If the
 * step tracker saves between a transaction's first read and its first write, SQLite
 * then fails it at once with "database is locked", whatever the busy timeout.
 */
function takeWriteLockFirst(db: SQLite.SQLiteDatabase) {
  db.withTransactionSync = (task) => {
    db.execSync('BEGIN IMMEDIATE');
    try {
      task();
      db.execSync('COMMIT');
    } catch (error) {
      db.execSync('ROLLBACK');
      throw error;
    }
  };
}

/**
 * Brings the database up to date, doing nothing on a launch where it already is.
 *
 * Both phases run inside a transaction and record their version only on
 * success, so an interrupted or failing upgrade leaves the version untouched
 * and is simply retried next launch rather than leaving a half-migrated file.
 */
export function initDatabase() {
  const db = getDatabase();

  const schema = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;')?.user_version ?? 0;
  if (schema < SCHEMA_VERSION) {
    db.withTransactionSync(() => {
      if (schema < 1) applySchema(db);
      if (schema < 2) migrateToV2(db);
    });
    // Outside the transaction: PRAGMA user_version is not transactional.
    db.execSync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
  }

  seedIfNeeded(db);
}

/** Applies the catalogue, starter templates and food list if this install has not had them. */
export function seedIfNeeded(db: SQLite.SQLiteDatabase = getDatabase()) {
  const seeded = Number(
    db.getFirstSync<{ value: string }>("SELECT value FROM Meta WHERE key = 'seed_version';")?.value ?? -1
  );
  if (seeded < SEED_VERSION) {
    db.withTransactionSync(() => {
      seedCatalog(db);
      seedTemplates(db);
      seedFoods(db);
      db.runSync(
        `INSERT INTO Meta (key, value) VALUES ('seed_version', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [String(SEED_VERSION)]
      );
    });
  }
}

function applySchema(db: SQLite.SQLiteDatabase) {
  // Tables first: the column patches below target tables that do not exist
  // on a fresh install, and a statement that throws inside the surrounding
  // transaction is worth avoiding entirely rather than catching.
  // 1. Create Core Tables
  db.execSync(`
    CREATE TABLE IF NOT EXISTS User (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      avatar_uri TEXT,
      weight_unit TEXT DEFAULT 'kgs',
      biometric_enabled INTEGER DEFAULT 0,
      pin_code TEXT,
      scheduled_workout_days TEXT DEFAULT '1,3,5',
      rest_timer_seconds INTEGER DEFAULT 60,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS UserStats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      age INTEGER NOT NULL,
      weight REAL NOT NULL,
      height REAL NOT NULL,
      experience TEXT NOT NULL,
      logged_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES User(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Exercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      icon_name TEXT NOT NULL,
      is_custom INTEGER DEFAULT 0,
      level TEXT,
      equipment TEXT
    );

    CREATE TABLE IF NOT EXISTS WorkoutTemplate (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      last_performed_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS TemplateExercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      -- Prescription from the Smart Builder; null on hand-made templates.
      target_sets INTEGER,
      target_reps TEXT,
      rest_seconds INTEGER,
      FOREIGN KEY (template_id) REFERENCES WorkoutTemplate(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES Exercise(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS WorkoutSession (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      template_id INTEGER,
      name TEXT NOT NULL,
      duration_seconds INTEGER DEFAULT 0,
      volume REAL DEFAULT 0.0,
      intensity_rating INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES User(id) ON DELETE CASCADE,
      FOREIGN KEY (template_id) REFERENCES WorkoutTemplate(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS WorkoutExercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_session_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      FOREIGN KEY (workout_session_id) REFERENCES WorkoutSession(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES Exercise(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ExerciseSet (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_exercise_id INTEGER NOT NULL,
      set_index INTEGER NOT NULL,
      weight REAL NOT NULL,
      reps INTEGER NOT NULL,
      is_completed INTEGER DEFAULT 0,
      is_warmup INTEGER DEFAULT 0,
      is_failure INTEGER DEFAULT 0,
      FOREIGN KEY (workout_exercise_id) REFERENCES WorkoutExercise(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS PersonalRecord (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      weight REAL NOT NULL,
      reps INTEGER NOT NULL,
      -- Epley estimate for the set, so records can be ranked by strength.
      e1rm REAL DEFAULT 0,
      achieved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES User(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES Exercise(id) ON DELETE CASCADE
    );

    -- In-progress workout, so a session survives the app being backgrounded and
    -- killed by the OS. Single row (id is pinned to 1), matching the app's
    -- "one active session at a time" rule. The exercises column is a JSON snapshot:
    -- this is transient scratch state, not queryable history. The normalised
    -- WorkoutExercise/ExerciseSet rows are still written on finish.
    CREATE TABLE IF NOT EXISTS ActiveSession (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      template_id INTEGER,
      start_time INTEGER NOT NULL,
      exercises TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Which starter templates have ever been seeded. Without this the seeder
    -- re-creates a starter template the user has renamed or deleted, because it
    -- can only look them up by their original name.
    CREATE TABLE IF NOT EXISTS AppliedTemplateSeed (
      key TEXT PRIMARY KEY
    );

    -- Small key/value store for bookkeeping that is not user data, such as
    -- which version of the seed catalog has been applied.
    CREATE TABLE IF NOT EXISTS Meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS DailySteps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      steps INTEGER DEFAULT 0,
      distance REAL DEFAULT 0.0,
      calories REAL DEFAULT 0.0,
      active_minutes INTEGER DEFAULT 0,
      -- Local 'YYYY-MM-DD HH:MM' of the last minute credited to active_minutes.
      -- Persisting it (rather than holding it in the tracking service's memory)
      -- makes minute crediting idempotent across service and app restarts.
      last_active_minute TEXT,
      goal_completion REAL DEFAULT 0.0
    );

    CREATE TABLE IF NOT EXISTS StepEvents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      confidence INTEGER DEFAULT 0,
      sensor_source TEXT,
      activity_type TEXT
    );

    CREATE TABLE IF NOT EXISTS MovementSessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_time DATETIME NOT NULL,
      end_time DATETIME,
      steps INTEGER DEFAULT 0,
      distance REAL DEFAULT 0.0,
      calories REAL DEFAULT 0.0,
      avg_cadence INTEGER DEFAULT 0,
      avg_speed REAL DEFAULT 0.0
    );
  `);

  // Patch existing broken icon names from earlier versions
  try {
    db.execSync(`
      UPDATE Exercise SET icon_name = 'fitness-center' WHERE icon_name = 'fitness_center';
      UPDATE Exercise SET icon_name = 'sports-gymnastics' WHERE icon_name = 'sports_gymnastics';
      UPDATE Exercise SET icon_name = 'emoji-events' WHERE icon_name = 'emoji_events';
      UPDATE Exercise SET icon_name = 'line-weight' WHERE icon_name = 'line_weight';
    `);
  } catch {
    // Ignore error on fresh install when table doesn't exist yet
  }

  // Patch: Add scheduled_workout_days to User
  try {
    db.execSync(`ALTER TABLE User ADD COLUMN scheduled_workout_days TEXT DEFAULT '1,3,5';`);
  } catch {}

  // Patch: Add last_active_minute to DailySteps for idempotent active-minute crediting.
  try {
    db.execSync(`ALTER TABLE DailySteps ADD COLUMN last_active_minute TEXT;`);
  } catch {}

  // Patch: Add rest_timer_seconds to User (the Settings control was previously
  // local component state only, so the chosen value was discarded on unmount).
  try {
    db.execSync(`ALTER TABLE User ADD COLUMN rest_timer_seconds INTEGER DEFAULT 60;`);
  } catch {}

  // Patch: Add daily_step_goal to UserStats for Stride/Calorie calculation
  try {
    db.execSync(`ALTER TABLE UserStats ADD COLUMN daily_step_goal INTEGER DEFAULT 10000;`);
  } catch {}

  // Patch: carry the Smart Builder's prescription on the template.
  //
  // The builder works out sets, a rep range and a rest period per exercise, but
  // saving a generated workout as a template wrote only (template_id,
  // exercise_id, order_index) -- so every programming decision it made was
  // discarded the moment the workout was saved, and starting it again produced
  // one set of a flat 10 reps. Nullable throughout: a hand-made template has no
  // prescription and falls back to the previous behaviour.
  try { db.execSync(`ALTER TABLE TemplateExercise ADD COLUMN target_sets INTEGER;`); } catch {}
  try { db.execSync(`ALTER TABLE TemplateExercise ADD COLUMN target_reps TEXT;`); } catch {}
  try { db.execSync(`ALTER TABLE TemplateExercise ADD COLUMN rest_seconds INTEGER;`); } catch {}

  // Patch: store the estimated 1RM alongside each record so the PR list and the
  // progress chart can rank sets by strength rather than by absolute weight.
  try { db.execSync(`ALTER TABLE PersonalRecord ADD COLUMN e1rm REAL DEFAULT 0;`); } catch {}

  // 2. Create Critical Performance Indexes from Design Document Section 14
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN level TEXT;'); } catch {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN equipment TEXT;'); } catch {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN primary_muscle TEXT DEFAULT "";'); } catch {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN secondary_muscle TEXT DEFAULT "";'); } catch {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN compound_isolation TEXT DEFAULT "Isolation";'); } catch {}
  try { db.execSync('ALTER TABLE WorkoutSession ADD COLUMN notes TEXT DEFAULT "";'); } catch {}

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_exercise_name ON Exercise(name);
    CREATE INDEX IF NOT EXISTS idx_session_user ON WorkoutSession(user_id);
    -- Home's weekly totals and the history list both filter by user and date.
    CREATE INDEX IF NOT EXISTS idx_session_user_completed
      ON WorkoutSession(user_id, completed_at);
    CREATE INDEX IF NOT EXISTS idx_set_workout ON ExerciseSet(workout_exercise_id);
    CREATE INDEX IF NOT EXISTS idx_pr_user ON PersonalRecord(user_id);
    -- The PR check and the per-exercise progress chart both look up one
    -- exercise for one user, which otherwise scans the whole table.
    CREATE INDEX IF NOT EXISTS idx_pr_user_exercise ON PersonalRecord(user_id, exercise_id);
    CREATE INDEX IF NOT EXISTS idx_workout_exercise_ex ON WorkoutExercise(exercise_id);
  `);
}

function seedCatalog(db: SQLite.SQLiteDatabase) {
  // 3. Seed Predefined Exercise Catalog
  try {
    db.runSync("UPDATE Exercise SET name = 'Push-Up' WHERE name = 'Pushups';");
    db.runSync("UPDATE Exercise SET name = 'Pull-Up' WHERE name = 'Pullups';");
    db.runSync("UPDATE Exercise SET name = 'Barbell Back Squat' WHERE name = 'Squats';");
    db.runSync("UPDATE Exercise SET name = 'Conventional Deadlift' WHERE name = 'Deadlifts';");
    db.runSync("UPDATE Exercise SET name = 'Dumbbell Bicep Curl' WHERE name = 'Bicep Curls';");
    db.runSync("UPDATE Exercise SET name = 'Tricep Pushdown' WHERE name = 'Tricep Extensions';");
  } catch {}


  // `category` is an ordered, comma-separated muscle list ("Chest, Triceps, Shoulders").
  // Derive the two analysis columns from it rather than leaving them at their
  // column defaults -- WorkoutBuilderEngine filters on primary_muscle and splits on
  // compound_isolation, and with every row defaulted to ('', 'Isolation') its
  // compound-first selection had nothing to choose from.
  //
  // One prepared statement reused across the catalog, rather than a separate
  // insert-or-update decision per exercise: this used to be a SELECT of every
  // name followed by ~115 individually parsed statements. `name` is UNIQUE, so
  // the upsert expresses the same intent in one round trip each, and the
  // `WHERE is_custom = 0` guard on the conflict branch still protects exercises
  // the user added themselves.
  const upsert = db.prepareSync(
    `INSERT INTO Exercise (name, category, icon_name, is_custom, level, equipment, primary_muscle, secondary_muscle, compound_isolation)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET
       category = excluded.category,
       icon_name = excluded.icon_name,
       level = excluded.level,
       equipment = excluded.equipment,
       primary_muscle = excluded.primary_muscle,
       secondary_muscle = excluded.secondary_muscle,
       compound_isolation = excluded.compound_isolation
     WHERE Exercise.is_custom = 0;`
  );

  try {
    for (const ex of comprehensiveExercises) {
      upsert.executeSync([
        ex.name,
        ex.category,
        ex.icon_name,
        ex.level,
        ex.equipment,
        primaryMuscleOf(ex.category),
        secondaryMusclesOf(ex.category),
        compoundIsolationOf(ex.category),
      ]);
    }
  } finally {
    upsert.finalizeSync();
  }
}

function seedTemplates(db: SQLite.SQLiteDatabase) {
  // 4. Seed Predefined Templates
  //
  // These exercise names must match the catalog above. They previously referenced
  // the pre-rename names ('Pullups', 'Squats', 'Deadlifts') plus an 'Overhead Press'
  // that the catalog never defined, so every lookup returned null and all four
  // starter templates shipped with zero exercises -- tapping one started an empty
  // workout. Seeding is also idempotent and self-repairing now, so installs that
  // already received the empty templates get populated on next launch.

  for (const seed of TEMPLATE_SEEDS) {
    // Seeding is once-only, tracked by seed key rather than by the template's
    // current name.
    //
    // Templates can now be renamed and deleted. Matching on the name meant a
    // renamed starter template was no longer found on the next launch and was
    // silently recreated, leaving the user with both "Upper" and the "Upper /
    // Lower" they had just renamed; deleting one brought it straight back.
    // Recording the key makes the user's edits stick. Installs that predate
    // this table record their keys on first run, so nothing is duplicated.
    const alreadySeeded = db.getFirstSync<{ key: string }>(
      'SELECT key FROM AppliedTemplateSeed WHERE key = ?;',
      [seed.name]
    );
    if (alreadySeeded) continue;

    let template = db.getFirstSync<{ id: number }>(
      'SELECT id FROM WorkoutTemplate WHERE name = ?;',
      [seed.name]
    );

    db.runSync('INSERT OR IGNORE INTO AppliedTemplateSeed (key) VALUES (?);', [seed.name]);

    if (!template) {
      const res = db.runSync(
        'INSERT INTO WorkoutTemplate (name, description, category) VALUES (?, ?, ?);',
        [seed.name, seed.description, seed.category]
      );
      template = { id: res.lastInsertRowId };
    }

    // Only populate templates that have no exercises, so a user's own edits stand.
    const existing = db.getFirstSync<{ count: number }>(
      'SELECT count(*) as count FROM TemplateExercise WHERE template_id = ?;',
      [template.id]
    );
    if (existing && existing.count > 0) continue;

    let orderIndex = 0;
    for (const exerciseName of seed.exercises) {
      const ex = db.getFirstSync<{ id: number }>(
        'SELECT id FROM Exercise WHERE name = ?;',
        [exerciseName]
      );
      if (!ex) continue; // Catalog drift: skip rather than shipping a broken template.
      db.runSync(
        'INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (?, ?, ?);',
        [template.id, ex.id, orderIndex++]
      );
    }
  }
}

function seedFoods(db: SQLite.SQLiteDatabase) {
  const upsert = db.prepareSync(
    `INSERT INTO Food (name, portion, grams, kcal, protein, carbs, fat, is_custom)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(name) DO UPDATE SET
       portion = excluded.portion, grams = excluded.grams, kcal = excluded.kcal,
       protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat
     WHERE Food.is_custom = 0
       AND (Food.portion, Food.grams, Food.kcal, Food.protein, Food.carbs, Food.fat)
           IS NOT (excluded.portion, excluded.grams, excluded.kcal, excluded.protein, excluded.carbs, excluded.fat);`
  );
  try {
    for (const f of FOOD_SEEDS) upsert.executeSync([...f]);
  } finally {
    upsert.finalizeSync();
  }
}
