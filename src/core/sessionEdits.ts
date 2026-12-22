/**
 * Edits to the exercises of an in-progress workout.
 *
 * These live apart from the store for one reason: every function here must
 * return wholly new objects along the path it changed, and that invariant is
 * worth testing rather than trusting.
 *
 * The bug that prompted it: the store copied the outer `exercises` array but
 * then wrote through to the same exercise object and the same `sets` array. The
 * top-level reference changed, so the screen re-rendered, but each exercise card
 * was memoised on an `ex` whose identity never moved -- and React Compiler
 * applies that memoisation automatically. The card went on rendering the old
 * set, so a weight the user typed reverted as soon as the field handed control
 * back to the model. Editing a weight simply did not work.
 */

export interface ExerciseSetState {
  id?: number;
  setIndex: number;
  weight: number;
  reps: number;
  isCompleted: boolean;
  isWarmup: boolean;
  isFailure: boolean;
  /** Absent on sessions saved before drop sets existed. */
  isDrop?: boolean;
  /** Rate of perceived exertion, 6 to 10 in halves. */
  rpe?: number | null;
}

export interface WorkoutExerciseState {
  id?: number;
  exerciseId: number;
  name: string;
  category: string;
  iconName: string;
  level?: string;
  equipment?: string;
  /** Prescribed rep range from the Smart Builder, e.g. "8-12". */
  targetReps?: string;
  /** Prescribed rest for this exercise, overriding the user's global default. */
  restSeconds?: number;
  /** Prescribed number of sets, when the workout carries one. */
  targetSets?: number;
  /** Exercises sharing a number are performed back to back. */
  supersetGroup?: number | null;
  sets: ExerciseSetState[];
}

/** Numbers the sets from zero, so `setIndex` always matches position. */
const reindex = (sets: ExerciseSetState[]): ExerciseSetState[] =>
  sets.map((s, i) => (s.setIndex === i ? s : { ...s, setIndex: i }));

/**
 * Replaces one exercise, giving the list a new identity.
 *
 * Out-of-range indices return the original list untouched: a stale callback
 * firing after an exercise was removed should do nothing, not throw.
 */
const replaceExercise = (
  exercises: WorkoutExerciseState[],
  index: number,
  next: WorkoutExerciseState,
): WorkoutExerciseState[] =>
  index < 0 || index >= exercises.length
    ? exercises
    : exercises.map((ex, i) => (i === index ? next : ex));

/** Applies `fields` to one set. */
export const withSetUpdated = (
  exercises: WorkoutExerciseState[],
  exerciseIndex: number,
  setIndex: number,
  fields: Partial<ExerciseSetState>,
): WorkoutExerciseState[] => {
  const target = exercises[exerciseIndex];
  if (!target || !target.sets[setIndex]) return exercises;

  return replaceExercise(exercises, exerciseIndex, {
    ...target,
    sets: target.sets.map((s, i) => (i === setIndex ? { ...s, ...fields } : s)),
  });
};

/**
 * Appends a set, carrying the previous set's numbers forward.
 *
 * Repeating the last set is the overwhelmingly common case in a working set
 * progression, so it saves the user retyping what they just did.
 */
export const withSetAdded = (
  exercises: WorkoutExerciseState[],
  exerciseIndex: number,
): WorkoutExerciseState[] => {
  const target = exercises[exerciseIndex];
  if (!target) return exercises;

  const previous = target.sets[target.sets.length - 1];
  const added: ExerciseSetState = {
    setIndex: target.sets.length,
    weight: previous ? previous.weight : 0,
    reps: previous ? previous.reps : 10,
    isCompleted: false,
    isWarmup: false,
    isFailure: false,
  };

  return replaceExercise(exercises, exerciseIndex, {
    ...target,
    sets: [...target.sets, added],
  });
};

/** Removes a set and renumbers the rest. */
export const withSetRemoved = (
  exercises: WorkoutExerciseState[],
  exerciseIndex: number,
  setIndex: number,
): WorkoutExerciseState[] => {
  const target = exercises[exerciseIndex];
  if (!target || !target.sets[setIndex]) return exercises;

  return replaceExercise(exercises, exerciseIndex, {
    ...target,
    sets: reindex(target.sets.filter((_, i) => i !== setIndex)),
  });
};

/** Puts a removed set back at its original position. */
export const withSetRestored = (
  exercises: WorkoutExerciseState[],
  exerciseIndex: number,
  setIndex: number,
  restored: ExerciseSetState,
): WorkoutExerciseState[] => {
  const target = exercises[exerciseIndex];
  if (!target) return exercises;

  const sets = [...target.sets];
  sets.splice(Math.max(0, Math.min(setIndex, sets.length)), 0, restored);

  return replaceExercise(exercises, exerciseIndex, {
    ...target,
    sets: reindex(sets),
  });
};

/** Moves an exercise one place up or down. Ends of the list are a no-op. */
export const withExerciseMoved = (
  exercises: WorkoutExerciseState[],
  index: number,
  direction: -1 | 1,
): WorkoutExerciseState[] => {
  const to = index + direction;
  if (!exercises[index] || !exercises[to]) return exercises;
  const next = [...exercises];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
};

/** Links an exercise with the one after it, or releases the group it is already in. */
export const withSupersetToggled = (
  exercises: WorkoutExerciseState[],
  index: number,
): WorkoutExerciseState[] => {
  const target = exercises[index];
  if (!target) return exercises;
  if (target.supersetGroup) {
    const group = target.supersetGroup;
    return exercises.map((ex) => (ex.supersetGroup === group ? { ...ex, supersetGroup: null } : ex));
  }
  const partner = exercises[index + 1];
  if (!partner) return exercises;
  const group = partner.supersetGroup ?? Math.max(0, ...exercises.map((e) => e.supersetGroup ?? 0)) + 1;
  return exercises.map((ex, i) => (i === index || i === index + 1 ? { ...ex, supersetGroup: group } : ex));
};

/**
 * Whether finishing a set should start the rest timer. Inside a superset, rest
 * comes after the last exercise of the group, not between its members.
 */
export const restsAfter = (exercises: WorkoutExerciseState[], index: number): boolean => {
  const group = exercises[index]?.supersetGroup;
  if (!group) return true;
  return !exercises.slice(index + 1).some((ex) => ex.supersetGroup === group);
};

/** Rewrites every weight, for a change of unit part-way through a workout. */
export const withWeightsConverted = (
  exercises: WorkoutExerciseState[],
  convert: (weight: number) => number,
): WorkoutExerciseState[] =>
  exercises.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => (s.weight ? { ...s, weight: convert(s.weight) } : s)),
  }));
