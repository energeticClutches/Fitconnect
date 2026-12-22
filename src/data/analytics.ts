/** Read-only aggregates for Today and Progress. Every figure comes from logged sets. */
import { getDatabase } from '../database/database';
import { muscleSegments } from '../database/catalog';
import { E1RM_REP_LIMIT } from '../core/oneRepMax';
import { addDaysToDateStr, parseLocalDateStr, todayLocalStr } from '../utils/dateUtils';

const WORKING = 'es.is_completed = 1 AND es.is_warmup = 0';
const E1RM = `es.weight * (1 + MIN(es.reps, ${E1RM_REP_LIMIT}) / 30.0)`;

export const mondayOf = (date: string): string => addDaysToDateStr(date, -((parseLocalDateStr(date).getDay() + 6) % 7));

export interface PeriodTotal {
  start: string;
  sessions: number;
  volumeKg: number;
  seconds: number;
}

/** Totals for each of the last `count` Monday-to-Sunday weeks, oldest first, empty weeks included. */
export const weeklyTotals = (userId: number, count: number, today = todayLocalStr()): PeriodTotal[] => {
  const first = addDaysToDateStr(mondayOf(today), -7 * (count - 1));
  const weeks = Array.from({ length: count }, (_, i) => ({ start: addDaysToDateStr(first, i * 7), sessions: 0, volumeKg: 0, seconds: 0 }));
  const index = new Map(weeks.map((w) => [w.start, w]));
  for (const r of dailyTotals(userId, first, today)) {
    const week = index.get(mondayOf(r.date));
    if (!week) continue;
    week.sessions += r.sessions;
    week.volumeKg += r.volumeKg;
    week.seconds += r.seconds;
  }
  return weeks;
};

/** The same for calendar months. */
export const monthlyTotals = (userId: number, count: number, today = todayLocalStr()): PeriodTotal[] => {
  const [y, m] = today.split('-').map(Number);
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(y, m - 1 - (count - 1 - i), 1, 12);
    return { start: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`, sessions: 0, volumeKg: 0, seconds: 0 };
  });
  const index = new Map(months.map((x) => [x.start.slice(0, 7), x]));
  for (const r of dailyTotals(userId, months[0].start, today)) {
    const month = index.get(r.date.slice(0, 7));
    if (!month) continue;
    month.sessions += r.sessions;
    month.volumeKg += r.volumeKg;
    month.seconds += r.seconds;
  }
  return months;
};

export interface DayTotal {
  date: string;
  sessions: number;
  volumeKg: number;
  seconds: number;
}

export const dailyTotals = (userId: number, from: string, to: string): DayTotal[] =>
  getDatabase().getAllSync(
    `SELECT date(completed_at, 'localtime') AS date, count(*) AS sessions,
            SUM(volume) AS volumeKg, SUM(duration_seconds) AS seconds
       FROM WorkoutSession
      WHERE user_id = ? AND completed_at IS NOT NULL AND date(completed_at, 'localtime') BETWEEN ? AND ?
      GROUP BY 1 ORDER BY 1;`,
    [userId, from, to],
  );

export interface MuscleLoad {
  muscle: string;
  /** Working sets where it is the primary mover count 1, secondary 0.5. */
  sets: number;
  /** Kilograms, credited to the primary mover only so the parts add up to the total. */
  volumeKg: number;
  days: number;
}

export const muscleLoads = (userId: number, from: string, to: string): MuscleLoad[] => {
  const rows = getDatabase().getAllSync<any>(
    `SELECT e.category, date(s.completed_at, 'localtime') AS day, count(*) AS sets, SUM(es.weight * es.reps) AS volume
       FROM ExerciseSet es
       JOIN WorkoutExercise we ON we.id = es.workout_exercise_id
       JOIN WorkoutSession s ON s.id = we.workout_session_id
       JOIN Exercise e ON e.id = we.exercise_id
      WHERE s.user_id = ? AND ${WORKING} AND date(s.completed_at, 'localtime') BETWEEN ? AND ?
      GROUP BY e.id, day;`,
    [userId, from, to],
  );
  const loads = new Map<string, { sets: number; volumeKg: number; days: Set<string> }>();
  for (const r of rows) {
    muscleSegments(r.category).forEach((muscle, i) => {
      const load = loads.get(muscle) ?? { sets: 0, volumeKg: 0, days: new Set<string>() };
      load.sets += i === 0 ? r.sets : r.sets / 2;
      if (i === 0) {
        load.volumeKg += r.volume;
        load.days.add(r.day);
      }
      loads.set(muscle, load);
    });
  }
  return [...loads].map(([muscle, l]) => ({ muscle, sets: l.sets, volumeKg: l.volumeKg, days: l.days.size })).sort((a, b) => b.sets - a.sets);
};

/**
 * Average change in estimated 1RM, this window against the one before, over the lifts
 * trained in both. Null when no lift can be compared, rather than a made-up zero.
 */
export const strengthChange = (userId: number, days = 30, today = todayLocalStr()): { percent: number; lifts: number } | null => {
  const from = addDaysToDateStr(today, -(days - 1));
  const before = addDaysToDateStr(from, -days);
  const rows = getDatabase().getAllSync<any>(
    `SELECT we.exercise_id AS id,
            MAX(CASE WHEN date(s.completed_at, 'localtime') >= ? THEN ${E1RM} END) AS now,
            MAX(CASE WHEN date(s.completed_at, 'localtime') < ? THEN ${E1RM} END) AS prev
       FROM ExerciseSet es
       JOIN WorkoutExercise we ON we.id = es.workout_exercise_id
       JOIN WorkoutSession s ON s.id = we.workout_session_id
      WHERE s.user_id = ? AND ${WORKING} AND es.weight > 0 AND es.reps > 0 AND date(s.completed_at, 'localtime') BETWEEN ? AND ?
      GROUP BY we.exercise_id HAVING now IS NOT NULL AND prev IS NOT NULL;`,
    [from, from, userId, before, today],
  );
  if (rows.length === 0) return null;
  return { percent: (rows.reduce((sum, r) => sum + (r.now / r.prev - 1), 0) / rows.length) * 100, lifts: rows.length };
};

/** The lifts trained most often since `from`, for the strength chart's picker. */
export const mainLifts = (userId: number, from: string, limit = 6): { id: number; name: string; sessions: number }[] =>
  getDatabase().getAllSync(
    `SELECT e.id, e.name, count(DISTINCT s.id) AS sessions
       FROM WorkoutExercise we
       JOIN WorkoutSession s ON s.id = we.workout_session_id
       JOIN Exercise e ON e.id = we.exercise_id
      WHERE s.user_id = ? AND date(s.completed_at, 'localtime') >= ?
        AND EXISTS (SELECT 1 FROM ExerciseSet es WHERE es.workout_exercise_id = we.id AND ${WORKING} AND es.weight > 0)
      GROUP BY e.id
      ORDER BY (e.name IN ('Barbell Bench Press', 'Barbell Back Squat', 'Conventional Deadlift')) DESC, sessions DESC, e.name
      LIMIT ?;`,
    [userId, from, limit],
  );

export const workoutDays = (userId: number): string[] =>
  getDatabase()
    .getAllSync<{ d: string }>(
      "SELECT date(completed_at, 'localtime') AS d FROM WorkoutSession WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY completed_at;", [userId])
    .map((r) => r.d);

export const recentRecords = (userId: number, limit = 5): { id: number; exercise_id: number; name: string; weight: number; reps: number; achieved_at: string }[] =>
  getDatabase().getAllSync(
    `SELECT pr.id, pr.exercise_id, e.name, pr.weight, pr.reps, pr.achieved_at
       FROM PersonalRecord pr JOIN Exercise e ON e.id = pr.exercise_id
      WHERE pr.user_id = ? ORDER BY pr.achieved_at DESC, pr.id DESC LIMIT ?;`,
    [userId, limit],
  );

/** Best weight at each rep count, plus most reps with no load, for one exercise. */
export const repRecords = (userId: number, exerciseId: number): { reps: number; weight: number; date: string }[] =>
  getDatabase().getAllSync(
    `SELECT es.reps, MAX(es.weight) AS weight, s.completed_at AS date
       FROM ExerciseSet es
       JOIN WorkoutExercise we ON we.id = es.workout_exercise_id
       JOIN WorkoutSession s ON s.id = we.workout_session_id
      WHERE s.user_id = ? AND we.exercise_id = ? AND ${WORKING} AND es.reps > 0
      GROUP BY es.reps ORDER BY es.reps;`,
    [userId, exerciseId],
  );

export interface ExerciseSession {
  sessionId: number;
  name: string;
  date: string;
  sets: { weight: number; reps: number; is_warmup: number }[];
}

export const exerciseSessions = (userId: number, exerciseId: number, limit = 20): ExerciseSession[] => {
  const rows = getDatabase().getAllSync<any>(
    `SELECT s.id, s.name, s.completed_at, es.weight, es.reps, es.is_warmup
       FROM (SELECT DISTINCT s.id, s.name, s.completed_at FROM WorkoutSession s
               JOIN WorkoutExercise we ON we.workout_session_id = s.id
               JOIN ExerciseSet es ON es.workout_exercise_id = we.id AND es.is_completed = 1
              WHERE s.user_id = ? AND we.exercise_id = ? AND s.completed_at IS NOT NULL
              ORDER BY s.completed_at DESC LIMIT ?) s
       JOIN WorkoutExercise we ON we.workout_session_id = s.id AND we.exercise_id = ?
       JOIN ExerciseSet es ON es.workout_exercise_id = we.id AND es.is_completed = 1
      ORDER BY s.completed_at DESC, es.set_index;`,
    [userId, exerciseId, limit, exerciseId],
  );
  const sessions: ExerciseSession[] = [];
  for (const r of rows) {
    if (sessions[sessions.length - 1]?.sessionId !== r.id) sessions.push({ sessionId: r.id, name: r.name, date: r.completed_at, sets: [] });
    sessions[sessions.length - 1].sets.push({ weight: r.weight, reps: r.reps, is_warmup: r.is_warmup });
  }
  return sessions;
};

export const recentExerciseIds = (userId: number, limit = 12): number[] =>
  getDatabase()
    .getAllSync<{ id: number }>(
      `SELECT we.exercise_id AS id FROM WorkoutExercise we JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE s.user_id = ? GROUP BY we.exercise_id ORDER BY MAX(s.completed_at) DESC LIMIT ?;`, [userId, limit])
    .map((r) => r.id);

/** Changes the parts of a finished workout that are opinion, not evidence. */
export const updateSessionReview = (sessionId: number, name: string, rating: number, notes: string) =>
  getDatabase().runSync('UPDATE WorkoutSession SET name = ?, intensity_rating = ?, notes = ? WHERE id = ?;', [name, rating, notes, sessionId]);

/** Removes a workout logged by mistake, with the records it set. The user confirms first. */
export const deleteSession = (sessionId: number) => {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `DELETE FROM PersonalRecord WHERE achieved_at = (SELECT completed_at FROM WorkoutSession WHERE id = ?)
         AND user_id = (SELECT user_id FROM WorkoutSession WHERE id = ?);`, [sessionId, sessionId]);
    db.runSync("UPDATE PlannedSession SET status = 'planned', session_id = NULL WHERE session_id = ?;", [sessionId]);
    db.runSync('DELETE FROM WorkoutSession WHERE id = ?;', [sessionId]);
  });
};
