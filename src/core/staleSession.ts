/**
 * Deciding when an in-progress workout has been abandoned.
 *
 * The active session is persisted so that Android reclaiming the app mid-set
 * loses nothing. The flip side is that nothing ever ended a session the user
 * simply walked away from: one left open overnight was restored the next day
 * with its timer reading eighteen hours, and would have been saved with that as
 * its duration had the user tapped Finish.
 *
 * A session is judged by when it was last touched, not when it began: a long
 * session that is still being logged is fine, a short one nobody has touched
 * for hours is not.
 */

import type { WorkoutExerciseState } from './sessionEdits';

/**
 * How long a session may sit untouched before it is closed.
 *
 * Longer than any plausible rest between sets, or a break mid-session, and
 * short enough that a session left open in the evening is closed before the
 * next morning's.
 */
export const ABANDON_AFTER_MS = 3 * 60 * 60 * 1000;

export interface SessionActivity {
  startTime: number;
  /** When the session was last edited. Absent on sessions saved before it existed. */
  lastActivityAt?: number;
  exercises: WorkoutExerciseState[];
}

/** The last moment the user did anything to the session. */
export const lastActivityOf = (session: SessionActivity): number =>
  Math.max(session.startTime, session.lastActivityAt ?? session.startTime);

export const isAbandoned = (session: SessionActivity, now: number): boolean =>
  now - lastActivityOf(session) > ABANDON_AFTER_MS;

/** Whether the session holds anything worth keeping: at least one ticked-off set. */
export const hasLoggedWork = (session: SessionActivity): boolean =>
  session.exercises.some(ex => ex.sets.some(s => s.isCompleted));

export type AbandonOutcome = 'keep' | 'save' | 'discard';

/**
 * What to do with a session, given the time now.
 *
 * An abandoned session with logged work is saved, since those sets were really
 * performed. One without any is discarded: it is a workout that was opened and
 * never started, and saving it would put an empty session in the history and a
 * false day on the streak.
 */
export const abandonOutcome = (session: SessionActivity, now: number): AbandonOutcome => {
  if (!isAbandoned(session, now)) return 'keep';
  return hasLoggedWork(session) ? 'save' : 'discard';
};
