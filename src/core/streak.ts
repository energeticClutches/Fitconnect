import { addDaysToDateStr, parseLocalDateStr } from '../utils/dateUtils';

export type WeekDayStatus = 'done' | 'today' | 'missed' | 'rest' | 'upcoming';

export interface WeekDay {
  date: string;
  /** 0 = Sunday .. 6 = Saturday, matching Date.getDay(). */
  dayOfWeek: number;
  status: WeekDayStatus;
  /** Intensity rating of the session logged that day, or 0. */
  rating: number;
}

export interface StreakResult {
  current: number;
  longest: number;
}

export type IsScheduled = (dateStr: string) => boolean;

/** The weekly pattern, with any one-off moves the user made on top of it. */
export const scheduleOf = (scheduledDays: number[], exceptions?: Map<string, boolean>): IsScheduled =>
  (dateStr) => exceptions?.get(dateStr) ?? scheduledDays.includes(parseLocalDateStr(dateStr).getDay());

/**
 * Whether a day keeps a streak alive.
 *
 * A scheduled day needs a session. A day that is not scheduled is a rest day the
 * plan asked for, so it passes: breaking someone's streak for resting on a
 * Tuesday when their programme says Mon/Wed/Fri would punish them for following
 * it. That is the one rule this app needs which a generic "every single day"
 * streak does not have.
 */
const dayHoldsStreak = (
  dateStr: string,
  isScheduled: IsScheduled,
  hasSession: (d: string) => boolean,
): boolean => hasSession(dateStr) || !isScheduled(dateStr);

/**
 * Consecutive days on plan, ending today.
 *
 * "On plan" means every scheduled day in the run was trained and every rest day
 * was a genuine rest day, so the figure counts calendar days rather than
 * sessions. The supporting copy in the UI carries the session count, because a
 * large number made mostly of rest days would otherwise overstate the effort.
 *
 * Today is special: a scheduled day with no session yet is *pending*, not
 * missed. It does not extend the streak, but it must not break it either —
 * otherwise the number collapses to zero every morning and only recovers once
 * the user trains, which is exactly backwards for something meant to motivate.
 */
export const computeStreak = (
  todayStr: string,
  scheduledDays: number[],
  hasSession: (dateStr: string) => boolean,
  lookbackDays: number = 365,
  exceptions?: Map<string, boolean>,
): StreakResult => {
  const isScheduled = scheduleOf(scheduledDays, exceptions);
  let current = 0;
  let cursor = todayStr;
  // A run must contain at least one session. Rest days extend a streak but must
  // not be able to start one, or a user who has never trained would be shown a
  // streak of 2 every Sunday evening simply for not having a scheduled day.
  let currentHasSession = false;

  const todayIsPending =
    !hasSession(todayStr) && isScheduled(todayStr);

  if (todayIsPending) {
    cursor = addDaysToDateStr(todayStr, -1);
  }

  for (let i = 0; i < lookbackDays; i++) {
    if (!dayHoldsStreak(cursor, isScheduled, hasSession)) break;
    if (hasSession(cursor)) currentHasSession = true;
    current++;
    cursor = addDaysToDateStr(cursor, -1);
  }

  if (!currentHasSession) current = 0;

  // Longest run anywhere in the window. Walk forward so a break resets cleanly.
  let longest = 0;
  let run = 0;
  let runHasSession = false;
  let day = addDaysToDateStr(todayStr, -(lookbackDays - 1));

  for (let i = 0; i < lookbackDays; i++) {
    const pending = day === todayStr && todayIsPending;

    if (pending || dayHoldsStreak(day, isScheduled, hasSession)) {
      if (!pending) {
        if (hasSession(day)) runHasSession = true;
        run++;
      }
      if (runHasSession && run > longest) longest = run;
    } else {
      run = 0;
      runHasSession = false;
    }
    day = addDaysToDateStr(day, 1);
  }

  return { current, longest: Math.max(longest, current) };
};

/**
 * The Monday-to-Sunday week containing [todayStr], as seven classified days.
 *
 * Monday-anchored to match the rest of the app's calendar conventions.
 */
export const buildWeekStrip = (params: {
  todayStr: string;
  scheduledDays: number[];
  hasSession: (dateStr: string) => boolean;
  ratingFor?: (dateStr: string) => number;
  exceptions?: Map<string, boolean>;
}): WeekDay[] => {
  const { todayStr, scheduledDays, hasSession, ratingFor } = params;
  const scheduledOn = scheduleOf(scheduledDays, params.exceptions);

  const todayDow = parseLocalDateStr(todayStr).getDay();
  const backToMonday = todayDow === 0 ? 6 : todayDow - 1;
  let cursor = addDaysToDateStr(todayStr, -backToMonday);

  const week: WeekDay[] = [];

  for (let i = 0; i < 7; i++) {
    const dayOfWeek = parseLocalDateStr(cursor).getDay();
    const isScheduled = scheduledOn(cursor);
    const trained = hasSession(cursor);

    let status: WeekDayStatus;
    if (trained) {
      status = 'done';
    } else if (cursor === todayStr) {
      status = 'today';
    } else if (cursor > todayStr) {
      status = isScheduled ? 'upcoming' : 'rest';
    } else {
      status = isScheduled ? 'missed' : 'rest';
    }

    week.push({
      date: cursor,
      dayOfWeek,
      status,
      rating: ratingFor ? ratingFor(cursor) : 0,
    });

    cursor = addDaysToDateStr(cursor, 1);
  }

  return week;
};

/** Sessions trained this week against the number of days the plan schedules. */
export const weekProgress = (week: WeekDay[], scheduledDays: number[]) => {
  const done = week.filter((d) => d.status === 'done').length;
  const target = scheduledDays.length || week.length;
  return { done, target };
};

/**
 * The supporting line under the streak figure.
 *
 * Derived from real state rather than generic praise: telling someone they are
 * "doing really great" in a week they have missed twice reads as an app that is
 * not paying attention.
 */
export const streakMessage = (params: {
  current: number;
  done: number;
  target: number;
  todayStatus: WeekDayStatus;
  missedThisWeek: number;
}): string => {
  const { current, done, target, todayStatus, missedThisWeek } = params;

  if (current === 0 && done === 0) return 'Train today to start a streak';
  if (todayStatus === 'done') {
    return done >= target ? 'Week complete, every session done' : `${done} of ${target} sessions this week`;
  }
  if (todayStatus === 'today') {
    return missedThisWeek > 0
      ? `${done} of ${target} done, today is scheduled`
      : `${done} of ${target} in, today is scheduled`;
  }
  if (missedThisWeek > 0) return `${done} of ${target} sessions, ${missedThisWeek} missed`;
  if (done >= target && target > 0) return 'Week complete, every session done';
  return `${done} of ${target} sessions this week`;
};

/** One line about this week for the Today screen. Knows a rest day from an open training day. */
export const weekLine = (w: { week: WeekDay[]; current: number; done: number; target: number; missedThisWeek: number }, today: string, isScheduled: IsScheduled): string => {
  const trainedToday = w.week.some((d) => d.date === today && d.status === 'done');
  const count = `${w.done} of ${w.target} workouts this week`;
  if (w.done >= w.target && w.target > 0) return `All ${w.target} workouts done this week.`;
  if (trainedToday) return `${count}.`;
  if (!isScheduled(today)) return w.done || w.missedThisWeek ? `${count}. Today is a rest day.` : 'Today is a rest day.';
  return w.done || w.missedThisWeek ? `${count}. Today is a training day.` : w.current > 0 ? 'Today is a training day.' : 'Finish today’s workout to start a streak.';
};
