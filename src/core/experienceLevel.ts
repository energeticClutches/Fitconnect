import type { ExperienceLevel } from './WorkoutBuilderEngine';

/**
 * Ordering of the experience levels the Smart Builder collects. Exercises in the
 * catalog carry the same labels in their `level` column.
 */
const LEVEL_RANK: Record<string, number> = {
  Beginner: 0,
  Intermediate: 1,
  Advanced: 2,
  Expert: 3,
};

/**
 * True when an exercise is suitable for someone at `userLevel`.
 *
 * Unknown or missing exercise levels are treated as the most accessible, so a gap
 * in the catalog never hides an exercise from beginners.
 */
export const isAtOrBelowLevel = (
  exerciseLevel: string | null | undefined,
  userLevel: ExperienceLevel
): boolean => {
  const exerciseRank = LEVEL_RANK[exerciseLevel ?? ''] ?? 0;
  const userRank = LEVEL_RANK[userLevel] ?? 1;
  return exerciseRank <= userRank;
};
