/** Search and filters for the exercise library. */
import { muscleSegments } from '../database/catalog';

export interface ExerciseRow {
  id: number;
  name: string;
  category: string;
  level: string;
  equipment: string;
  primary_muscle: string;
  secondary_muscle: string | null;
  compound_isolation: string;
  is_custom: number;
}

export interface ExerciseFilters {
  query: string;
  muscles: string[];
  equipment: string[];
  levels: string[];
  kind: 'Compound' | 'Isolation' | null;
}

export const NO_FILTERS: ExerciseFilters = { query: '', muscles: [], equipment: [], levels: [], kind: null };

export const filterCount = (f: ExerciseFilters): number => f.equipment.length + f.levels.length + (f.kind ? 1 : 0);

const ALIASES: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', rdl: 'romanian deadlift', ohp: 'military press', abs: 'core', lats: 'upper back', fly: 'flye' };

const normalise = (s: string) => s.toLowerCase().replace(/[-'’&()]/g, ' ').replace(/\s+/g, ' ').trim();

/** Every word must match somewhere, in any order. Names that match outrank muscles that match. */
export const searchExercises = (all: ExerciseRow[], f: ExerciseFilters): ExerciseRow[] => {
  const words = normalise(f.query).split(' ').filter(Boolean).flatMap((w) => (ALIASES[w] ?? w).split(' '));
  return all
    .filter((e) => {
      const muscles = muscleSegments(e.category);
      if (f.muscles.length && !muscles.some((m) => f.muscles.includes(m))) return false;
      if (f.equipment.length && !f.equipment.includes(e.equipment)) return false;
      if (f.levels.length && !f.levels.includes(e.level)) return false;
      if (f.kind && e.compound_isolation !== f.kind) return false;
      if (!words.length) return true;
      // "DB" is how two catalogue names spell dumbbell.
      const text = normalise(`${e.name} ${e.category} ${e.equipment}`).replace(/\bdb\b/g, 'dumbbell');
      return words.every((w) => text.includes(w));
    })
    .map((e) => {
      const name = normalise(e.name).replace(/\bdb\b/g, 'dumbbell');
      const rank = !words.length ? 0 : name.startsWith(words[0]) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2;
      // Someone filtering by chest wants chest presses before dips.
      const primary = f.muscles.length && !f.muscles.includes(e.primary_muscle) ? 1 : 0;
      return { e, rank: rank * 2 + primary };
    })
    .sort((a, b) => a.rank - b.rank || a.e.name.localeCompare(b.e.name))
    .map((x) => x.e);
};
