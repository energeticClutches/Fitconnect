import * as SQLite from 'expo-sqlite';
import {
  comprehensiveExercises,
  TEMPLATE_SEEDS,
  primaryMuscleOf,
  compoundIsolationOf,
} from './catalog';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('fitconnect.db');
    // Enable Foreign Key support
    dbInstance.execSync('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

export function initDatabase() {
  const db = getDatabase();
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
    CREATE INDEX IF NOT EXISTS idx_set_workout ON ExerciseSet(workout_exercise_id);
    CREATE INDEX IF NOT EXISTS idx_pr_user ON PersonalRecord(user_id);
  `);

  // 3. Seed Predefined Exercise Catalog
  try {
    db.runSync("UPDATE Exercise SET name = 'Push-Up' WHERE name = 'Pushups';");
    db.runSync("UPDATE Exercise SET name = 'Pull-Up' WHERE name = 'Pullups';");
    db.runSync("UPDATE Exercise SET name = 'Barbell Back Squat' WHERE name = 'Squats';");
    db.runSync("UPDATE Exercise SET name = 'Conventional Deadlift' WHERE name = 'Deadlifts';");
    db.runSync("UPDATE Exercise SET name = 'Dumbbell Bicep Curl' WHERE name = 'Bicep Curls';");
    db.runSync("UPDATE Exercise SET name = 'Tricep Pushdown' WHERE name = 'Tricep Extensions';");
  } catch {}


  const existingExercises = db.getAllSync<{ name: string }>('SELECT name FROM Exercise;');
  const existingNames = new Set(existingExercises.map(e => e.name));

  // `category` is an ordered, comma-separated muscle list ("Chest, Triceps, Shoulders").
  // Derive the two analysis columns from it rather than leaving them at their
  // column defaults -- WorkoutBuilderEngine filters on primary_muscle and splits on
  // compound_isolation, and with every row defaulted to ('', 'Isolation') its
  // compound-first selection had nothing to choose from.

  for (const ex of comprehensiveExercises) {
    const primaryMuscle = primaryMuscleOf(ex.category);
    const compoundIsolation = compoundIsolationOf(ex.category);

    if (!existingNames.has(ex.name)) {
      db.runSync(
        `INSERT INTO Exercise (name, category, icon_name, is_custom, level, equipment, primary_muscle, compound_isolation)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?);`,
        [ex.name, ex.category, ex.icon_name, ex.level, ex.equipment, primaryMuscle, compoundIsolation]
      );
    } else {
      db.runSync(
        `UPDATE Exercise SET category = ?, icon_name = ?, level = ?, equipment = ?,
                             primary_muscle = ?, compound_isolation = ?
         WHERE name = ? AND is_custom = 0;`,
        [ex.category, ex.icon_name, ex.level, ex.equipment, primaryMuscle, compoundIsolation, ex.name]
      );
    }
  }

  // 4. Seed Predefined Templates
  //
  // These exercise names must match the catalog above. They previously referenced
  // the pre-rename names ('Pullups', 'Squats', 'Deadlifts') plus an 'Overhead Press'
  // that the catalog never defined, so every lookup returned null and all four
  // starter templates shipped with zero exercises -- tapping one started an empty
  // workout. Seeding is also idempotent and self-repairing now, so installs that
  // already received the empty templates get populated on next launch.

  for (const seed of TEMPLATE_SEEDS) {
    let template = db.getFirstSync<{ id: number }>(
      'SELECT id FROM WorkoutTemplate WHERE name = ?;',
      [seed.name]
    );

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
