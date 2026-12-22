/** Decides which reminders should exist. Kept apart from the notification calls so it can be tested. */
import { addDaysToDateStr, parseLocalDateStr } from '../utils/dateUtils';

export interface PlannedReminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

export interface ReminderInput {
  now: Date;
  today: string;
  isScheduled: (date: string) => boolean;
  /** Name of the planned session on a date, if the plan has one. */
  sessionOn: (date: string) => string | null;
  trainedToday: boolean;
  streak: number;
  workout: { on: boolean; at: number };
  streakOn: boolean;
}

export const REMINDER_PREFIX = 'fitconnect-reminder-';
/** Far enough to cover a holiday, short enough to go quiet if the app is no longer used. */
const DAYS_AHEAD = 14;
const STREAK_AT = 20 * 60;

export const planReminders = (i: ReminderInput): PlannedReminder[] => {
  const out: PlannedReminder[] = [];
  const at = (date: string, minutes: number) => {
    const d = parseLocalDateStr(date);
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return d;
  };
  for (let n = 0; n < DAYS_AHEAD; n++) {
    const date = addDaysToDateStr(i.today, n);
    if (!i.isScheduled(date) || (n === 0 && i.trainedToday)) continue;
    const session = i.sessionOn(date);
    if (i.workout.on) {
      out.push({ id: `${REMINDER_PREFIX}workout-${date}`, at: at(date, i.workout.at), title: session ? `${session} today` : 'Training day', body: 'Your workout is ready when you are.' });
    }
    // Only for tonight: whether a later day keeps the streak depends on days not yet lived.
    if (i.streakOn && n === 0 && i.streak > 0) {
      out.push({ id: `${REMINDER_PREFIX}streak-${date}`, at: at(date, STREAK_AT), title: `Keep your ${i.streak}-day streak`, body: `${session ?? 'Today’s workout'} is still open. Moving it to another day also keeps the streak.` });
    }
  }
  return out.filter((r) => r.at.getTime() > i.now.getTime());
};
