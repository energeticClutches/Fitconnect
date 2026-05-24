import * as SQLite from 'expo-sqlite';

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
  
  // 1. Create Core Tables
  db.execSync(`
    CREATE TABLE IF NOT EXISTS User (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      avatar_uri TEXT,
      weight_unit TEXT DEFAULT 'lbs',
      biometric_enabled INTEGER DEFAULT 0,
      pin_code TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS Exercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      icon_name TEXT NOT NULL,
      is_custom INTEGER DEFAULT 0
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
  `);

  // 2. Create Critical Performance Indexes from Design Document Section 14
  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_exercise_name ON Exercise(name);
    CREATE INDEX IF NOT EXISTS idx_session_user ON WorkoutSession(user_id);
    CREATE INDEX IF NOT EXISTS idx_set_workout ON ExerciseSet(workout_exercise_id);
    CREATE INDEX IF NOT EXISTS idx_pr_user ON PersonalRecord(user_id);
  `);

  // 3. Seed Predefined Exercise Catalog
  const exerciseCount = db.getFirstSync<{ count: number }>('SELECT count(*) as count FROM Exercise;');
  if (exerciseCount && exerciseCount.count === 0) {
    const defaultExercises = [
      { name: 'Barbell Bench Press', category: 'Chest', icon_name: 'fitness_center' },
      { name: 'Incline Dumbbell Press', category: 'Chest', icon_name: 'fitness_center' },
      { name: 'Pushups', category: 'Chest', icon_name: 'sports_gymnastics' },
      { name: 'Pullups', category: 'Back', icon_name: 'sports_gymnastics' },
      { name: 'Barbell Row', category: 'Back', icon_name: 'fitness_center' },
      { name: 'Squats', category: 'Legs', icon_name: 'directions_run' },
      { name: 'Deadlifts', category: 'Legs', icon_name: 'fitness_center' },
      { name: 'Overhead Press', category: 'Shoulders', icon_name: 'fitness_center' },
      { name: 'Bicep Curls', category: 'Arms', icon_name: 'fitness_center' },
      { name: 'Tricep Extensions', category: 'Arms', icon_name: 'fitness_center' },
    ];
    
    for (const ex of defaultExercises) {
      db.runSync(
        'INSERT INTO Exercise (name, category, icon_name, is_custom) VALUES (?, ?, ?, 0);',
        [ex.name, ex.category, ex.icon_name]
      );
    }
  }

  // 4. Seed Predefined Templates
  const templateCount = db.getFirstSync<{ count: number }>('SELECT count(*) as count FROM WorkoutTemplate;');
  if (templateCount && templateCount.count === 0) {
    // Insert Templates
    db.runSync("INSERT INTO WorkoutTemplate (name, description, category) VALUES ('Push Day', 'Chest, Shoulders & Triceps focus', 'Push');");
    db.runSync("INSERT INTO WorkoutTemplate (name, description, category) VALUES ('Pull Day', 'Back & Biceps focus', 'Pull');");
    db.runSync("INSERT INTO WorkoutTemplate (name, description, category) VALUES ('Legs', 'Quads, Hamstrings & Calves focus', 'Legs');");
    db.runSync("INSERT INTO WorkoutTemplate (name, description, category) VALUES ('Upper / Lower', 'Alternating upper and lower body tracks', 'Split');");
    
    // Seed template exercises
    // Bench Press and Dumbbell Press for Push Day (ID: 1)
    const benchPress = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Barbell Bench Press';");
    const dbPress = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Incline Dumbbell Press';");
    const ohp = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Overhead Press';");
    
    if (benchPress && dbPress && ohp) {
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (1, ?, 0);", [benchPress.id]);
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (1, ?, 1);", [dbPress.id]);
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (1, ?, 2);", [ohp.id]);
    }
    
    // Pullups and Row for Pull Day (ID: 2)
    const pullups = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Pullups';");
    const row = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Barbell Row';");
    const bicep = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Bicep Curls';");
    
    if (pullups && row && bicep) {
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (2, ?, 0);", [pullups.id]);
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (2, ?, 1);", [row.id]);
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (2, ?, 2);", [bicep.id]);
    }

    // Squats and Deadlifts for Legs (ID: 3)
    const squats = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Squats';");
    const deadlifts = db.getFirstSync<{ id: number }>("SELECT id FROM Exercise WHERE name = 'Deadlifts';");
    
    if (squats && deadlifts) {
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (3, ?, 0);", [squats.id]);
      db.runSync("INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (3, ?, 1);", [deadlifts.id]);
    }
  }
}
