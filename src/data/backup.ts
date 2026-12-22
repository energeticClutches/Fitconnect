import { CURRENT_SCHEMA_VERSION, getDatabase, seedIfNeeded } from '../database/database';
import { createBackup } from '../core/backupFormat';
import type { Backup, Row } from '../core/backupFormat';
import { toDisplayWeight } from '../utils/unitConversion';

/**
 * Everything the user owns, parents before children. Left out: the workout in
 * progress, seeding bookkeeping, and the raw step sensor log, whose totals are in
 * DailySteps.
 */
const BACKUP_TABLES = [
  'User', 'UserStats', 'UserPreference', 'Exercise', 'WorkoutTemplate', 'TemplateExercise', 'AppliedTemplateSeed',
  'Program', 'ProgramDay', 'WorkoutSession', 'WorkoutExercise', 'ExerciseSet', 'PersonalRecord', 'PlannedSession',
  'ScheduleException', 'ProgressionLog', 'DailySteps', 'Food', 'MealEntry', 'Challenge', 'Tombstone',
];

export const readBackup = (photo?: string | null): Backup => {
  const db = getDatabase();
  const tables: Record<string, Row[]> = {};
  db.withTransactionSync(() => {
    for (const t of BACKUP_TABLES) tables[t] = db.getAllSync<Row>(`SELECT * FROM ${t};`);
  });
  return createBackup(tables, CURRENT_SCHEMA_VERSION, new Date().toISOString(), photo);
};

/**
 * Replaces everything on the device with the backup, or changes nothing.
 *
 * One transaction, with foreign keys checked before it commits. Columns are matched
 * against the live schema, so a backup from an older version restores with defaults
 * for anything added since.
 */
export const restoreBackup = (backup: Backup) => {
  const db = getDatabase();
  db.execSync('PRAGMA foreign_keys = OFF;');
  try {
    db.withTransactionSync(() => {
      db.runSync('DELETE FROM ActiveSession;');
      for (const t of [...BACKUP_TABLES].reverse()) db.runSync(`DELETE FROM ${t};`);
      for (const t of BACKUP_TABLES) {
        // Clearing the tables above recorded a deletion for every row the backup is about to bring back.
        if (t === 'Tombstone') db.runSync('DELETE FROM Tombstone;');
        const rows = backup.tables[t] ?? [];
        if (rows.length === 0) continue;
        const known = db.getAllSync<{ name: string }>(`PRAGMA table_info(${t});`).map((c) => c.name);
        const columns = known.filter((c) => c in rows[0]);
        const insert = db.prepareSync(`INSERT OR REPLACE INTO ${t} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')});`);
        try {
          for (const row of rows) insert.executeSync(columns.map((c) => row[c] ?? null));
        } finally {
          insert.finalizeSync();
        }
      }
      if (db.getAllSync('PRAGMA foreign_key_check;').length > 0) {
        throw new Error('This backup is missing some of its records and cannot be restored.');
      }
      // Re-applies the catalogue, so a restore from an older version gets newer entries too.
      db.runSync("DELETE FROM Meta WHERE key = 'seed_version';");
    });
  } finally {
    db.execSync('PRAGMA foreign_keys = ON;');
  }
  seedIfNeeded(db);
};

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // A leading =, +, - or @ would run as a formula when the file is opened in a spreadsheet.
  const safe = typeof v === 'string' && /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const workoutsCsv = (unit: string): string => {
  const rows = getDatabase().getAllSync<any>(
    `SELECT s.name AS session, strftime('%Y-%m-%d %H:%M', s.completed_at, 'localtime') AS finished, e.name AS exercise,
            es.set_index, es.weight, es.reps, es.is_completed, es.is_warmup, es.is_failure, es.is_drop, es.rpe,
            s.intensity_rating AS rating, s.notes
       FROM WorkoutSession s
       JOIN WorkoutExercise we ON we.workout_session_id = s.id
       JOIN Exercise e ON e.id = we.exercise_id
       JOIN ExerciseSet es ON es.workout_exercise_id = we.id
      WHERE s.completed_at IS NOT NULL
      ORDER BY s.completed_at DESC, we.order_index, es.set_index;`,
  );
  const header = ['Workout', 'Finished', 'Exercise', 'Set', 'Type', 'Weight', 'Unit', 'Reps', 'RPE', 'Completed', 'Session rating', 'Notes'];
  const lines = rows.map((r) => [
    r.session, r.finished, r.exercise, r.set_index + 1,
    r.is_warmup ? 'Warm-up' : r.is_drop ? 'Drop' : r.is_failure ? 'Failure' : 'Working',
    toDisplayWeight(r.weight, unit), unit === 'lbs' ? 'lb' : 'kg', r.reps, r.rpe, r.is_completed ? 'Yes' : 'No', r.rating || '', r.notes,
  ]);
  return [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\n') + '\n';
};
