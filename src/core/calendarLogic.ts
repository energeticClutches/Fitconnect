import { scheduleOf } from './streak';
import { toLocalDateStr, parseLocalDateStr, addDaysToDateStr } from '../utils/dateUtils';

export type DayStatus = 'completed' | 'makeup' | 'missed' | 'rest';

export interface CalendarSession {
  name?: string;
  intensity_rating?: number;
  duration_seconds?: number;
  muscle_groups?: string | null;
  notes?: string | null;
}

export interface CalendarDay {
  date: string;
  status: DayStatus;
  rating: number;
  isMuted: boolean;
  isToday: boolean;
  workoutName: string;
  durationSeconds: number;
  muscleGroups: string;
  notes: string;
}

/**
 * Pads a date range out to whole Monday-to-Sunday weeks, so the rendered grid
 * always lines up under the Mon-Sun column headers.
 */
export const gridBounds = (startStr: string, endStr: string): { gridStart: string; gridEnd: string } => {
  const startDay = parseLocalDateStr(startStr).getDay(); // 0 = Sunday
  const endDay = parseLocalDateStr(endStr).getDay();

  const padBefore = startDay === 0 ? 6 : startDay - 1;
  const padAfter = endDay === 0 ? 0 : 7 - endDay;

  return {
    gridStart: addDaysToDateStr(startStr, -padBefore),
    gridEnd: addDaysToDateStr(endStr, padAfter),
  };
};

/**
 * Classifies a single calendar day against the user's weekly schedule.
 *
 * - completed: a workout was logged on a scheduled day
 * - makeup:    a workout was logged on a non-scheduled (rest) day
 * - missed:    a scheduled day, in the past, with no workout
 * - rest:      everything else, including today and future scheduled days
 *
 * Today is never "missed": the day is not over yet.
 *
 * Note that a logged session counts as completed regardless of its intensity
 * rating. Status previously keyed off `rating > 0`, so a session stored with a
 * rating of 0 (the column default, e.g. older rows) was displayed as a missed or
 * rest day even though the workout existed.
 */
export const classifyDay = (
  dateStr: string,
  todayStr: string,
  scheduledDays: number[],
  hasSession: boolean,
  exceptions?: Map<string, boolean>
): DayStatus => {
  const isScheduled = scheduleOf(scheduledDays, exceptions)(dateStr);

  if (hasSession) return isScheduled ? 'completed' : 'makeup';
  if (isScheduled && dateStr < todayStr) return 'missed';
  return 'rest';
};

/**
 * Builds the padded calendar grid. Days outside [startStr, endStr] are included so
 * the weeks are whole, but flagged `isMuted` so the UI can dim them.
 */
export const buildCalendarGrid = (params: {
  startStr: string;
  endStr: string;
  todayStr: string;
  scheduledDays: number[];
  sessionsByDate: Map<string, CalendarSession>;
  exceptions?: Map<string, boolean>;
}): CalendarDay[] => {
  const { startStr, endStr, todayStr, scheduledDays, sessionsByDate } = params;
  const { gridStart, gridEnd } = gridBounds(startStr, endStr);

  const grid: CalendarDay[] = [];
  let cursor = gridStart;

  // Bounded to keep a malformed range from spinning forever (2 years of days).
  for (let guard = 0; cursor <= gridEnd && guard < 800; guard++) {
    const session = sessionsByDate.get(cursor);

    grid.push({
      date: cursor,
      status: classifyDay(cursor, todayStr, scheduledDays, !!session, params.exceptions),
      rating: session?.intensity_rating ?? 0,
      isMuted: cursor < startStr || cursor > endStr,
      isToday: cursor === todayStr,
      workoutName: session?.name ?? '',
      durationSeconds: session?.duration_seconds ?? 0,
      muscleGroups: session?.muscle_groups
        ? session.muscle_groups.split(',').filter((m: string) => m).join(', ')
        : '',
      notes: session?.notes ?? '',
    });

    cursor = addDaysToDateStr(cursor, 1);
  }

  return grid;
};

export { toLocalDateStr };
