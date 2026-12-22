/** Everything the Today screen shows, read in one pass. */
import type { ProgressionSettings, Recommendation } from '../core/progression';
import { primaryMuscleOf } from '../database/catalog';
import { getDatabase } from '../database/database';
import { addDaysToDateStr, todayLocalStr } from '../utils/dateUtils';
import { recommendAll } from './progression';
import { activeProgram, plannedSessions } from './programs';
import type { ActiveProgram, PlannedSession } from './programs';
import { readTemplate } from './templates';
import type { TemplateItem } from './templates';

export interface Lift extends TemplateItem {
  rec: Recommendation;
  /** Heaviest working weight ever logged, in kilograms. */
  bestKg: number | null;
}

export type TodayState =
  /** A session is planned for today. */
  | { kind: 'session'; program: ActiveProgram; session: PlannedSession; lifts: Lift[] }
  /** The most recent planned session was missed and is still open. */
  | { kind: 'missed'; program: ActiveProgram; session: PlannedSession; lifts: Lift[] }
  | { kind: 'rest'; program: ActiveProgram; session: PlannedSession; lifts: Lift[] }
  | { kind: 'finished'; program: ActiveProgram }
  | { kind: 'none' };

export interface DoneToday {
  id: number;
  name: string;
  volume: number;
  duration_seconds: number;
}

export const bestWeights = (userId: number, exerciseIds: number[]): Map<number, number> =>
  exerciseIds.length === 0 ? new Map() : new Map(
    getDatabase().getAllSync<any>(
      `SELECT we.exercise_id AS id, MAX(es.weight) AS best
         FROM ExerciseSet es JOIN WorkoutExercise we ON we.id = es.workout_exercise_id JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE s.user_id = ? AND es.is_completed = 1 AND es.is_warmup = 0 AND es.reps > 0 AND we.exercise_id IN (${exerciseIds.map(() => '?').join(',')})
        GROUP BY we.exercise_id;`, [userId, ...exerciseIds]).map((r) => [r.id, r.best]));

export const liftsOf = (userId: number, templateId: number, settings: ProgressionSettings): Lift[] => {
  const items = readTemplate(templateId)?.items ?? [];
  const recs = recommendAll(userId, items.map((i) => ({ exerciseId: i.exerciseId, name: i.name, primaryMuscle: primaryMuscleOf(i.category), prescribed: i.reps })), settings);
  const best = bestWeights(userId, items.map((i) => i.exerciseId));
  return items.map((i) => ({ ...i, rec: recs.get(i.exerciseId)!, bestKg: best.get(i.exerciseId) ?? null }));
};

/** How long a missed session stays on offer before Today moves on to the next one. */
const CATCH_UP_DAYS = 6;

export const readToday = (userId: number, settings: ProgressionSettings, today = todayLocalStr()): { state: TodayState; done: DoneToday[] } => {
  const done = getDatabase().getAllSync<DoneToday>(
    "SELECT id, name, volume, duration_seconds FROM WorkoutSession WHERE user_id = ? AND date(completed_at, 'localtime') = ? ORDER BY completed_at;", [userId, today]);
  const program = activeProgram(userId);
  if (!program) return { state: { kind: 'none' }, done };

  const sessions = plannedSessions(program.id, addDaysToDateStr(today, -CATCH_UP_DAYS), undefined, today);
  const due = sessions.find((p) => p.date === today && p.status === 'planned');
  if (due) return { state: { kind: 'session', program, session: due, lifts: liftsOf(userId, due.templateId, settings) }, done };

  // Nothing left today, so the last missed session can use the space, unless one was just finished.
  const missed = done.length === 0 ? [...sessions].reverse().find((p) => p.status === 'missed') : undefined;
  if (missed) return { state: { kind: 'missed', program, session: missed, lifts: liftsOf(userId, missed.templateId, settings) }, done };

  const next = sessions.find((p) => p.date > today && p.status === 'planned');
  if (next) return { state: { kind: 'rest', program, session: next, lifts: liftsOf(userId, next.templateId, settings) }, done };
  return { state: { kind: 'finished', program }, done };
};
