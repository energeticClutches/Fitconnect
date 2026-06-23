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
  // Patch existing broken icon names from earlier versions
  try {
    db.execSync(`
      UPDATE Exercise SET icon_name = 'fitness-center' WHERE icon_name = 'fitness_center';
      UPDATE Exercise SET icon_name = 'sports-gymnastics' WHERE icon_name = 'sports_gymnastics';
      UPDATE Exercise SET icon_name = 'emoji-events' WHERE icon_name = 'emoji_events';
      UPDATE Exercise SET icon_name = 'line-weight' WHERE icon_name = 'line_weight';
    `);
  } catch (e) {
    // Ignore error on fresh install when table doesn't exist yet
  }

  // Patch: Add scheduled_workout_days to User
  try {
    db.execSync(`ALTER TABLE User ADD COLUMN scheduled_workout_days TEXT DEFAULT '1,3,5';`);
  } catch (e) {}

  // Patch: Add daily_step_goal to UserStats for Stride/Calorie calculation
  try {
    db.execSync(`ALTER TABLE UserStats ADD COLUMN daily_step_goal INTEGER DEFAULT 10000;`);
  } catch (e) {}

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

    CREATE TABLE IF NOT EXISTS DailySteps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      steps INTEGER DEFAULT 0,
      distance REAL DEFAULT 0.0,
      calories REAL DEFAULT 0.0,
      active_minutes INTEGER DEFAULT 0,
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
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN level TEXT;'); } catch (e) {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN equipment TEXT;'); } catch (e) {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN primary_muscle TEXT DEFAULT "";'); } catch (e) {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN secondary_muscle TEXT DEFAULT "";'); } catch (e) {}
  try { db.execSync('ALTER TABLE Exercise ADD COLUMN compound_isolation TEXT DEFAULT "Isolation";'); } catch (e) {}
  try { db.execSync('ALTER TABLE WorkoutSession ADD COLUMN notes TEXT DEFAULT "";'); } catch (e) {}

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
  } catch (e) {}

    const comprehensiveExercises = [
      { name: 'Push-Up', category: 'Chest, Triceps, Shoulders', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Knee Push-Up', category: 'Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Bodyweight Squat', category: 'Quads, Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Glute Bridge', category: 'Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Plank', category: 'Core', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Side Plank', category: 'Core, Obliques', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Superman Hold', category: 'Lower Back, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Bird Dog', category: 'Core, Lower Back', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Dead Bug', category: 'Core', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Wall Sit', category: 'Quads, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Jumping Jacks', category: 'Full Body', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Step-Up', category: 'Quads, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Reverse Lunge', category: 'Quads, Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Calf Raise', category: 'Calves', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Dumbbell Bicep Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
      { name: 'Hammer Curl', category: 'Biceps, Forearms', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
      { name: 'Dumbbell Shoulder Press', category: 'Shoulders', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
      { name: 'Lateral Raise', category: 'Shoulders', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
      { name: 'Single-Arm DB Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
      { name: 'Chest Press Machine', category: 'Chest, Triceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
      { name: 'Lat Pulldown', category: 'Upper Back, Biceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
      { name: 'Seated Cable Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
      { name: 'Tricep Pushdown', category: 'Triceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
      { name: 'Leg Press', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
      { name: 'Leg Curl Machine', category: 'Hamstrings', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
      { name: 'Seated Calf Raise', category: 'Calves', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
      { name: 'Hyperextension', category: 'Lower Back, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Face Pull', category: 'Rear Delts, Traps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
      { name: 'Mountain Climbers', category: 'Core, Full Body', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
      { name: 'Band Hip Circle', category: 'Glutes', icon_name: 'line-weight', level: 'Beginner', equipment: 'Bands' },
      { name: 'Barbell Bench Press', category: 'Chest, Triceps, Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Incline Dumbbell Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Decline Push-Up', category: 'Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Pull-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Chin-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Barbell Back Squat', category: 'Quads, Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Romanian Deadlift', category: 'Hamstrings, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Dips', category: 'Triceps, Chest', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Arnold Press', category: 'Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Barbell Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'T-Bar Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Cable Flye', category: 'Chest', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Cable' },
      { name: 'Preacher Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Skull Crusher', category: 'Triceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Barbell Military Press', category: 'Shoulders, Triceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Front Raise', category: 'Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Reverse Flye', category: 'Rear Delts', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Bulgarian Split Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Weighted Walking Lunge', category: 'Quads, Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Barbell Hip Thrust', category: 'Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Box Jump', category: 'Quads, Calves', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Hanging Knee Raise', category: 'Core', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Russian Twist', category: 'Core, Obliques', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
      { name: 'Cable Woodchop', category: 'Core, Obliques', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Cable' },
      { name: 'Battle Ropes', category: 'Full Body', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Other' },
      { name: 'Kettlebell Swing', category: 'Glutes, Hamstrings, Core', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Kettlebell' },
      { name: 'Goblet Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Kettlebell' },
      { name: 'Concentration Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
      { name: 'Close Grip Bench Press', category: 'Triceps, Chest', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Z-Press', category: 'Shoulders, Core', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
      { name: 'Conventional Deadlift', category: 'Full Body, Lower Back, Hamstrings', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Sumo Deadlift', category: 'Quads, Glutes, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Front Squat', category: 'Quads, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Paused Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Weighted Pull-Up', category: 'Upper Back, Biceps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Weighted Dips', category: 'Triceps, Chest', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
      { name: 'Pendlay Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Incline Barbell Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: "Farmer's Walk", category: 'Full Body, Traps, Forearms', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
      { name: 'Trap Bar Deadlift', category: 'Full Body, Quads', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Pistol Squat', category: 'Quads, Glutes, Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
      { name: 'Nordic Curl', category: 'Hamstrings', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
      { name: 'Good Morning', category: 'Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Dragon Flag', category: 'Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
      { name: 'Hanging Leg Raise', category: 'Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
      { name: 'Zercher Squat', category: 'Quads, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Rack Pull', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Single Leg Deadlift', category: 'Hamstrings, Glutes, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Landmine Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Landmine Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Overhead Carry', category: 'Full Body, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
      { name: 'Cable Crunch', category: 'Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Cable' },
      { name: 'GHD Sit-Up', category: 'Core, Hip Flexors', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
      { name: 'Reverse Hyper', category: 'Glutes, Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
      { name: 'Spider Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
      { name: 'Jefferson Curl', category: 'Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Hatfield Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Seal Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Lat Pull-Over', category: 'Upper Back, Chest', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Cable' },
      { name: 'Meadows Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
      { name: 'Clean & Jerk', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
      { name: 'Snatch', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
      { name: 'Power Clean', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
      { name: 'Power Snatch', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
      { name: 'Handstand Push-Up', category: 'Shoulders, Triceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'One-Arm Push-Up', category: 'Chest, Triceps, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'One-Arm Pull-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Planche Push-Up', category: 'Chest, Shoulders, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Front Lever', category: 'Upper Back, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Back Lever', category: 'Upper Back, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Human Flag', category: 'Core, Shoulders', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Ring Muscle-Up', category: 'Upper Back, Chest, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
      { name: 'Bar Muscle-Up', category: 'Upper Back, Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
      { name: 'Atlas Stone Lift', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
      { name: 'Tire Flip', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
      { name: 'Yoke Walk', category: 'Full Body, Core', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
      { name: 'Log Press', category: 'Shoulders, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
      { name: 'Safety Bar Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Deficit Deadlift', category: 'Full Body, Hamstrings', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Tempo Squat (5-0-5)', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Paused Deadlift', category: 'Full Body, Lower Back', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Competition Bench Press', category: 'Chest, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Banded Deadlift', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Sumo High Pull', category: 'Full Body, Shoulders', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
      { name: 'Weighted GHD Extension', category: 'Glutes, Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    ];

  const existingExercises = db.getAllSync<{ name: string }>('SELECT name FROM Exercise;');
  const existingNames = new Set(existingExercises.map(e => e.name));

  for (const ex of comprehensiveExercises) {
    if (!existingNames.has(ex.name)) {
      db.runSync(
        'INSERT INTO Exercise (name, category, icon_name, is_custom, level, equipment) VALUES (?, ?, ?, 0, ?, ?);',
        [ex.name, ex.category, ex.icon_name, ex.level, ex.equipment]
      );
    } else {
      db.runSync(
        'UPDATE Exercise SET category = ?, icon_name = ?, level = ?, equipment = ? WHERE name = ? AND is_custom = 0;',
        [ex.category, ex.icon_name, ex.level, ex.equipment, ex.name]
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
