import { getDatabase } from '../database/database';
import { recommend } from '../core/progression';
import type { PerformedSession, ProgressionSettings, Recommendation } from '../core/progression';
import { isTimedExercise } from '../core/timedExercises';

/** Working sets of every session that included these exercises, oldest first. */
export const performedSessions = (userId: number, exerciseIds: number[]): Map<number, PerformedSession[]> => {
  const result = new Map<number, PerformedSession[]>();
  if (exerciseIds.length === 0) return result;

  const rows = getDatabase().getAllSync<any>(
    `SELECT s.id AS session_id, we.exercise_id, we.target_reps, we.target_sets, s.completed_at, es.weight, es.reps
       FROM WorkoutExercise we
       JOIN WorkoutSession s ON s.id = we.workout_session_id
       JOIN ExerciseSet es ON es.workout_exercise_id = we.id
      WHERE we.exercise_id IN (${exerciseIds.map(() => '?').join(',')})
        AND s.user_id = ? AND s.completed_at IS NOT NULL
        AND es.is_completed = 1 AND es.is_warmup = 0 AND COALESCE(es.is_drop, 0) = 0
      ORDER BY s.completed_at ASC, we.id ASC, es.set_index ASC;`,
    [...exerciseIds, userId],
  );

  // An exercise listed twice in one workout is still one session.
  const latest = new Map<number, number>();
  for (const r of rows) {
    const list = result.get(r.exercise_id) ?? [];
    if (latest.get(r.exercise_id) !== r.session_id) {
      list.push({ date: r.completed_at, sets: [], targetReps: r.target_reps, targetSets: r.target_sets });
      result.set(r.exercise_id, list);
      latest.set(r.exercise_id, r.session_id);
    }
    list[list.length - 1].sets.push({ weight: r.weight, reps: r.reps });
  }
  return result;
};

export interface LiftRequest {
  exerciseId: number;
  name: string;
  primaryMuscle: string;
  prescribed?: string | null;
}

/** Suggestions for a whole workout from one query. */
export const recommendAll = (
  userId: number, lifts: LiftRequest[], settings: ProgressionSettings, now = Date.now(),
): Map<number, Recommendation> => {
  const history = performedSessions(userId, [...new Set(lifts.map((l) => l.exerciseId))]);
  return new Map(
    lifts.map((l) => [
      l.exerciseId,
      recommend(
        history.get(l.exerciseId) ?? [],
        { primaryMuscle: l.primaryMuscle, timed: isTimedExercise(l.name) },
        settings,
        { prescribed: l.prescribed, now },
      ),
    ]),
  );
};

export interface LiftStatus extends LiftRequest {
  recommendation: Recommendation;
  lastDone: string;
}

/** Every lift trained in the last eight weeks with its next step, changes first. */
export const liftStatuses = (userId: number, settings: ProgressionSettings, now = Date.now()): LiftStatus[] => {
  const since = new Date(now - 56 * 86400000).toISOString();
  const lifts = getDatabase().getAllSync<any>(
    `SELECT e.id, e.name, e.primary_muscle, MAX(s.completed_at) AS last_done,
            (SELECT w2.target_reps FROM WorkoutExercise w2 JOIN WorkoutSession s2 ON s2.id = w2.workout_session_id
              WHERE w2.exercise_id = e.id AND s2.user_id = s.user_id ORDER BY s2.completed_at DESC LIMIT 1) AS target_reps
       FROM WorkoutExercise we
       JOIN WorkoutSession s ON s.id = we.workout_session_id
       JOIN Exercise e ON e.id = we.exercise_id
      WHERE s.user_id = ? AND s.completed_at >= ?
        AND EXISTS (SELECT 1 FROM ExerciseSet es WHERE es.workout_exercise_id = we.id
                     AND es.is_completed = 1 AND es.is_warmup = 0 AND COALESCE(es.is_drop, 0) = 0)
      GROUP BY e.id;`,
    [userId, since],
  );
  const requests = lifts.map((l) => ({
    exerciseId: l.id as number, name: l.name as string, primaryMuscle: (l.primary_muscle ?? '') as string,
    prescribed: l.target_reps as string | null, lastDone: l.last_done as string,
  }));
  const recs = recommendAll(userId, requests, settings, now);
  const order: Record<string, number> = { deload: 0, increase: 1, resume: 2, hold: 3, ease_in: 4, repeat: 5, baseline: 6 };
  return requests
    .map((r) => ({ ...r, recommendation: recs.get(r.exerciseId)! }))
    .sort((a, b) => order[a.recommendation.action] - order[b.recommendation.action] || b.lastDone.localeCompare(a.lastDone));
};
