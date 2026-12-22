/**
 * What counts as a working set.
 *
 * The app used to disagree with itself: `getLastPerformance` filtered warm-ups
 * out of the "last time" summary, while volume totals and personal-record
 * detection counted every completed set. A lifter who logs three warm-up sets
 * before their top set therefore saw a volume figure inflated by work they did
 * not really do, and in principle could set a "record" with a warm-up.
 *
 * One predicate, used by every consumer, so the answer is the same everywhere.
 */
export interface WorkingSetLike {
  isCompleted: boolean;
  isWarmup: boolean;
  weight: number;
  reps: number;
}

/** A set counts only if the user ticked it off and it was not a warm-up. */
export const isWorkingSet = (set: WorkingSetLike): boolean =>
  set.isCompleted && !set.isWarmup;

/**
 * Total load moved, in whatever unit the weights are already in.
 *
 * Warm-ups excluded, per above. Sets with a zero weight (bodyweight movements
 * logged without a load) contribute nothing, which is the existing behaviour.
 */
export const totalVolume = (sets: WorkingSetLike[]): number =>
  sets.reduce((sum, s) => (isWorkingSet(s) ? sum + s.weight * s.reps : sum), 0);
