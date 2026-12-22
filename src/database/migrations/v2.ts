import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Rows a future account could own. Each carries a stable `uuid`, an `updated_at`
 * and leaves a tombstone when deleted, all maintained by triggers.
 *
 * Nothing reads these today. They exist because integer ids are only unique on
 * one device, and adding global ids after people have years of history is far
 * harder than adding them now. Triggers rather than application code, so the
 * native step service and any future write path are covered without remembering to.
 */
export const SYNCABLE_TABLES = [
  'User',
  'UserStats',
  'WorkoutTemplate',
  'TemplateExercise',
  'WorkoutSession',
  'WorkoutExercise',
  'ExerciseSet',
  'PersonalRecord',
  'DailySteps',
  'Program',
  'ProgramDay',
  'PlannedSession',
  'ProgressionLog',
  'Food',
  'MealEntry',
  'Challenge',
] as const;

const hasColumn = (db: SQLiteDatabase, table: string, column: string) =>
  db.getAllSync<{ name: string }>(`PRAGMA table_info(${table});`).some((c) => c.name === column);

const addColumn = (db: SQLiteDatabase, table: string, column: string, type: string) => {
  if (!hasColumn(db, table, column)) db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type};`);
};

/** Additive only: no existing column is changed and no existing row is removed. */
export function migrateToV2(db: SQLiteDatabase) {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS Program (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      goal TEXT NOT NULL,
      experience TEXT NOT NULL,
      days_per_week INTEGER NOT NULL,
      equipment TEXT NOT NULL,
      weekdays TEXT NOT NULL,
      weeks INTEGER NOT NULL DEFAULT 4,
      start_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES User(id) ON DELETE CASCADE
    );

    -- A programme day is an ordinary template, so editing, starting and history all reuse it.
    CREATE TABLE IF NOT EXISTS ProgramDay (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL,
      day_index INTEGER NOT NULL,
      weekday INTEGER NOT NULL,
      template_id INTEGER NOT NULL,
      FOREIGN KEY (program_id) REFERENCES Program(id) ON DELETE CASCADE,
      FOREIGN KEY (template_id) REFERENCES WorkoutTemplate(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS PlannedSession (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL,
      template_id INTEGER NOT NULL,
      week INTEGER NOT NULL,
      scheduled_date TEXT NOT NULL,
      original_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned',
      session_id INTEGER,
      FOREIGN KEY (program_id) REFERENCES Program(id) ON DELETE CASCADE,
      FOREIGN KEY (template_id) REFERENCES WorkoutTemplate(id) ON DELETE CASCADE,
      FOREIGN KEY (session_id) REFERENCES WorkoutSession(id) ON DELETE SET NULL
    );

    -- One-off changes to the weekly schedule, made when a session is moved ahead of time.
    CREATE TABLE IF NOT EXISTS ScheduleException (
      date TEXT PRIMARY KEY,
      is_scheduled INTEGER NOT NULL
    );

    -- What the engine suggested before a session, against what was then lifted.
    CREATE TABLE IF NOT EXISTS ProgressionLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      session_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      suggested_weight REAL,
      suggested_reps INTEGER,
      previous_weight REAL,
      reason TEXT,
      followed INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES User(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES Exercise(id) ON DELETE CASCADE,
      FOREIGN KEY (session_id) REFERENCES WorkoutSession(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS UserPreference (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Food (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      portion TEXT NOT NULL,
      grams REAL NOT NULL DEFAULT 0,
      kcal REAL NOT NULL,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      is_custom INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS MealEntry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      slot TEXT NOT NULL,
      food_id INTEGER NOT NULL,
      servings REAL NOT NULL DEFAULT 1,
      eaten INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (food_id) REFERENCES Food(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Challenge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      target REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS Tombstone (
      table_name TEXT NOT NULL,
      uuid TEXT NOT NULL,
      deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (table_name, uuid)
    );
  `);

  addColumn(db, 'User', 'goal', 'TEXT');
  addColumn(db, 'User', 'equipment', 'TEXT');
  addColumn(db, 'ExerciseSet', 'is_drop', 'INTEGER DEFAULT 0');
  addColumn(db, 'ExerciseSet', 'rpe', 'REAL');
  // The target in force on the day, so an old session is never re-judged against today's plan.
  addColumn(db, 'WorkoutExercise', 'target_sets', 'INTEGER');
  addColumn(db, 'WorkoutExercise', 'target_reps', 'TEXT');
  addColumn(db, 'WorkoutExercise', 'rest_seconds', 'INTEGER');
  addColumn(db, 'WorkoutExercise', 'superset_group', 'INTEGER');
  addColumn(db, 'ActiveSession', 'planned_id', 'INTEGER');
  // One row is one sensor delivery, not one step. Without the count, hourly charts plot deliveries.
  addColumn(db, 'StepEvents', 'steps', 'INTEGER DEFAULT 0');

  // Every catalogue entry's secondary muscles were derivable but never stored.
  db.execSync(`
    UPDATE Exercise
       SET secondary_muscle = trim(substr(category, instr(category, ',') + 1))
     WHERE instr(category, ',') > 0 AND COALESCE(secondary_muscle, '') = '';
  `);

  // MovementSessions was created by earlier versions and never written or read.
  const unused = db.getFirstSync("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'MovementSessions';");
  if (unused && db.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM MovementSessions;')?.n === 0) {
    db.execSync('DROP TABLE MovementSessions;');
  }

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_we_session ON WorkoutExercise(workout_session_id);
    CREATE INDEX IF NOT EXISTS idx_template_exercise ON TemplateExercise(template_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_step_events_time ON StepEvents(timestamp);
    CREATE INDEX IF NOT EXISTS idx_planned_date ON PlannedSession(program_id, scheduled_date);
    CREATE INDEX IF NOT EXISTS idx_meal_date ON MealEntry(date);
    CREATE INDEX IF NOT EXISTS idx_progression_exercise ON ProgressionLog(exercise_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_user_stats ON UserStats(user_id, logged_at);
    -- Each of these is a prefix of, or identical to, an index that already exists.
    DROP INDEX IF EXISTS idx_exercise_name;
    DROP INDEX IF EXISTS idx_session_user;
    DROP INDEX IF EXISTS idx_pr_user;
  `);

  for (const table of SYNCABLE_TABLES) {
    addColumn(db, table, 'uuid', 'TEXT');
    addColumn(db, table, 'updated_at', 'DATETIME');
    db.execSync(`
      UPDATE ${table} SET uuid = lower(hex(randomblob(16))), updated_at = CURRENT_TIMESTAMP WHERE uuid IS NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_uuid_${table} ON ${table}(uuid);
      CREATE TRIGGER IF NOT EXISTS trg_${table}_insert AFTER INSERT ON ${table} WHEN NEW.uuid IS NULL BEGIN
        UPDATE ${table} SET uuid = lower(hex(randomblob(16))), updated_at = CURRENT_TIMESTAMP WHERE rowid = NEW.rowid;
      END;
      CREATE TRIGGER IF NOT EXISTS trg_${table}_update AFTER UPDATE ON ${table} WHEN NEW.updated_at IS OLD.updated_at BEGIN
        UPDATE ${table} SET updated_at = CURRENT_TIMESTAMP WHERE rowid = NEW.rowid;
      END;
      CREATE TRIGGER IF NOT EXISTS trg_${table}_delete AFTER DELETE ON ${table} WHEN OLD.uuid IS NOT NULL BEGIN
        INSERT OR REPLACE INTO Tombstone (table_name, uuid, deleted_at) VALUES ('${table}', OLD.uuid, CURRENT_TIMESTAMP);
      END;
    `);
  }
}
