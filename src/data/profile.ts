import { getDatabase, seedIfNeeded } from '../database/database';

/** Tables holding anything the user made or logged. Children first. */
const USER_TABLES = [
  'ActiveSession', 'ProgressionLog', 'ExerciseSet', 'WorkoutExercise', 'PersonalRecord', 'PlannedSession', 'ProgramDay', 'Program',
  'WorkoutSession', 'TemplateExercise', 'WorkoutTemplate', 'MealEntry', 'Challenge', 'ScheduleException',
  'UserPreference', 'UserStats', 'User', 'DailySteps', 'StepEvents',
];

/**
 * Returns the app to its first-launch state.
 *
 * Deleting only the profile used to leave templates, custom exercises and step
 * history behind for whoever set the app up next. Tombstones go too: this is a
 * wipe of the device, not a deletion to be passed on.
 */
export const eraseEverything = () => {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const table of USER_TABLES) db.runSync(`DELETE FROM ${table};`);
    db.runSync('DELETE FROM Exercise WHERE is_custom = 1;');
    db.runSync('DELETE FROM Food WHERE is_custom = 1;');
    db.runSync('DELETE FROM AppliedTemplateSeed;');
    db.runSync("DELETE FROM Meta WHERE key = 'seed_version';");
    db.runSync('DELETE FROM Tombstone;');
  });
  seedIfNeeded();
};

export const readScheduleExceptions = (): Map<string, boolean> =>
  new Map(
    getDatabase()
      .getAllSync<{ date: string; is_scheduled: number }>('SELECT date, is_scheduled FROM ScheduleException;')
      .map((r) => [r.date, r.is_scheduled === 1]),
  );

export const bodyweightHistory = (userId: number): { date: string; weight: number }[] =>
  getDatabase().getAllSync(
    `SELECT date(logged_at, 'localtime') AS date, weight FROM UserStats u
      WHERE user_id = ? AND id = (
        SELECT id FROM UserStats x WHERE x.user_id = u.user_id
         AND date(x.logged_at, 'localtime') = date(u.logged_at, 'localtime') ORDER BY x.logged_at DESC LIMIT 1)
      ORDER BY logged_at ASC;`,
    [userId],
  );

/**
 * The day the user started: registration, or the first logged session if that is older.
 * Training days before it were never missed, whatever the weekly schedule says.
 */
export const startedOn = (userId: number): string =>
  getDatabase().getFirstSync<{ d: string | null }>(
    `SELECT MIN(d) AS d FROM (
       SELECT date(created_at, 'localtime') AS d FROM User WHERE id = ?
       UNION ALL SELECT date(MIN(completed_at), 'localtime') FROM WorkoutSession WHERE user_id = ?);`, [userId, userId])?.d ?? '';
