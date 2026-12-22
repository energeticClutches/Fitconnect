/** Personal challenges and training milestones. Progress is always measured from logged data. */
import { addDaysToDateStr, parseLocalDateStr } from '../utils/dateUtils';

export type ChallengeKind = 'sessions' | 'volume' | 'steps' | 'records';

export const CHALLENGE_KINDS: { kind: ChallengeKind; title: string; detail: string; targets: number[] }[] = [
  { kind: 'sessions', title: 'Sessions', detail: 'Finish a number of workouts', targets: [8, 12, 16, 20] },
  { kind: 'volume', title: 'Volume', detail: 'Lift a total load', targets: [10000, 25000, 50000, 100000] },
  { kind: 'steps', title: 'Steps', detail: 'Walk a total step count', targets: [100000, 200000, 300000] },
  { kind: 'records', title: 'Records', detail: 'Set new personal records', targets: [3, 5, 10] },
];

export const CHALLENGE_LENGTHS = [14, 30, 60];

export type ChallengeStatus = 'active' | 'complete' | 'ended';

export interface ChallengeState {
  progress: number;
  fraction: number;
  status: ChallengeStatus;
  daysLeft: number;
  /** Where an even pace would have you by now, 0 to 1. */
  pace: number;
}

export const challengeState = (
  c: { target: number; start_date: string; end_date: string }, progress: number, today: string,
): ChallengeState => {
  const span = (a: string, b: string) => Math.round((parseLocalDateStr(b).getTime() - parseLocalDateStr(a).getTime()) / 86400000);
  const total = span(c.start_date, c.end_date) + 1;
  const daysLeft = Math.max(0, span(today, c.end_date) + 1);
  const fraction = Math.min(1, progress / c.target);
  return {
    progress, fraction, daysLeft,
    pace: Math.min(1, Math.max(0, (total - daysLeft + (daysLeft > 0 ? 1 : 0)) / total)),
    status: progress >= c.target ? 'complete' : today > c.end_date ? 'ended' : 'active',
  };
};

export const challengeEnd = (start: string, days: number) => addDaysToDateStr(start, days - 1);

export interface Milestone {
  title: string;
  /** Local calendar day it was reached, or null. */
  reachedOn: string | null;
  remaining: number;
}

const COUNTS = [1, 5, 10, 25, 50, 100, 250];

/** `days` holds the local date of every finished workout, oldest first. */
export const workoutMilestones = (days: string[], today: string): Milestone[] => {
  const byCount = COUNTS.map((n) => ({
    title: n === 1 ? 'First workout' : `${n} workouts`,
    reachedOn: days[n - 1] ?? null,
    remaining: Math.max(0, n - days.length),
  }));
  const monthMark = days[0] ? addDaysToDateStr(days[0], 30) : null;
  // One month of training means still training a month in, not merely having installed the app.
  const month = monthMark ? days.find((d) => d >= monthMark) ?? null : null;
  const left = monthMark && today < monthMark
    ? Math.round((parseLocalDateStr(monthMark).getTime() - parseLocalDateStr(today).getTime()) / 86400000) : 0;
  return [...byCount.slice(0, 3), { title: 'One month in', reachedOn: month, remaining: month ? 0 : left }, ...byCount.slice(3)];
};
