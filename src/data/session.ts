/** History the live workout needs, read once per exercise rather than per keystroke. */
import { getDatabase } from '../database/database';
import type { ProgressionSettings, Recommendation } from '../core/progression';
import type { WorkoutExerciseState } from '../core/sessionEdits';
import { primaryMuscleOf } from '../database/catalog';
import { useStore } from '../core/store';
import { recommendAll } from './progression';
import { bestWeights } from './today';

export interface SessionContext {
  rec: Recommendation;
  last: { weight: number; reps: number }[];
  lastDate: string | null;
  bestKg: number | null;
  records: { weight: number; reps: number }[];
}

export const sessionContext = (userId: number, exercises: WorkoutExerciseState[], settings: ProgressionSettings, now: number): Map<number, SessionContext> => {
  const ids = [...new Set(exercises.map((e) => e.exerciseId))];
  const recs = recommendAll(userId, exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.name, primaryMuscle: primaryMuscleOf(e.category), prescribed: e.targetReps })), settings, now);
  const best = bestWeights(userId, ids);
  const db = getDatabase();
  return new Map(ids.map((id) => {
    const last = useStore.getState().getLastPerformance(id);
    return [id, {
      rec: recs.get(id)!,
      last: last?.sets ?? [],
      lastDate: last?.performedAt ?? null,
      bestKg: best.get(id) ?? null,
      records: db.getAllSync<{ weight: number; reps: number }>('SELECT weight, reps FROM PersonalRecord WHERE user_id = ? AND exercise_id = ?;', [userId, id]),
    }];
  }));
};
