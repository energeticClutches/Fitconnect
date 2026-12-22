import { getDatabase } from '../database/database';
import { comprehensiveExercises } from '../database/catalog';
import { buildPlan, planDates, sortWeekdays, PLAN_WEEKS } from '../core/programPlan';
import type { EquipmentAccess, PlanInput, TrainingGoal, TrainingPlan } from '../core/programPlan';
import type { ExperienceLevel } from '../core/WorkoutBuilderEngine';
import { addDaysToDateStr, parseLocalDateStr, todayLocalStr } from '../utils/dateUtils';

export interface ActiveProgram {
  id: number;
  name: string;
  goal: TrainingGoal;
  experience: ExperienceLevel;
  equipment: EquipmentAccess;
  weekdays: number[];
  weeks: number;
  startDate: string;
  endDate: string;
}

export interface PlannedSession {
  id: number;
  templateId: number;
  name: string;
  week: number;
  date: string;
  originalDate: string;
  /** `missed` is worked out from the date; it is never stored. */
  status: 'planned' | 'done' | 'skipped' | 'missed';
  sessionId: number | null;
  exercises: number;
  exerciseNames: string;
}

export const previewPlan = (input: PlanInput): TrainingPlan => buildPlan(input, comprehensiveExercises);

/**
 * Saves a plan and makes it the active one. The previous plan is archived, not
 * deleted: its finished sessions and its templates stay, so history keeps its names.
 */
export const activatePlan = (userId: number, input: PlanInput, name?: string, start = todayLocalStr()): number => {
  const db = getDatabase();
  const plan = previewPlan(input);
  const ids = new Map(db.getAllSync<any>('SELECT id, name FROM Exercise;').map((e) => [e.name, e.id as number]));
  let programId = 0;

  db.withTransactionSync(() => {
    archive(userId);
    programId = db.runSync(
      `INSERT INTO Program (user_id, name, goal, experience, days_per_week, equipment, weekdays, weeks, start_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [userId, name ?? plan.name, input.goal, input.experience, plan.days.length, input.equipment,
        sortWeekdays(input.weekdays).join(','), plan.weeks, start],
    ).lastInsertRowId;

    const templateIds = plan.days.map((day, i) => {
      const templateId = db.runSync(
        "INSERT INTO WorkoutTemplate (name, description, category) VALUES (?, ?, 'Programme');", [day.name, day.focus],
      ).lastInsertRowId;
      day.exercises.forEach((ex, order) =>
        db.runSync(
          'INSERT INTO TemplateExercise (template_id, exercise_id, order_index, target_sets, target_reps, rest_seconds) VALUES (?, ?, ?, ?, ?, ?);',
          [templateId, ids.get(ex.name)!, order, ex.sets, ex.reps, ex.restSeconds],
        ));
      db.runSync('INSERT INTO ProgramDay (program_id, day_index, weekday, template_id) VALUES (?, ?, ?, ?);', [programId, i, day.weekday, templateId]);
      return templateId;
    });

    schedule(programId, templateIds, input.weekdays, start, plan.weeks);
  });
  return programId;
};

const archive = (userId: number) => {
  const db = getDatabase();
  // A move only ever meant something for the plan it was made in, and only looking ahead.
  db.runSync('DELETE FROM ScheduleException WHERE date >= ?;', [todayLocalStr()]);
  db.runSync("DELETE FROM PlannedSession WHERE status = 'planned' AND scheduled_date >= ? AND program_id IN (SELECT id FROM Program WHERE user_id = ? AND status = 'active');", [todayLocalStr(), userId]);
  db.runSync("UPDATE Program SET status = 'archived' WHERE user_id = ? AND status = 'active';", [userId]);
};

const schedule = (programId: number, templateIds: number[], weekdays: number[], start: string, weeks: number) => {
  const db = getDatabase();
  for (const d of planDates(weekdays, start, weeks)) {
    db.runSync('INSERT INTO PlannedSession (program_id, template_id, week, scheduled_date, original_date) VALUES (?, ?, ?, ?, ?);',
      [programId, templateIds[d.dayIndex], d.week, d.date, d.date]);
  }
};

export const endPlan = (userId: number) => getDatabase().withTransactionSync(() => archive(userId));

/** Adds another four weeks of the same days, edits included, after the last planned date. */
export const extendPlan = (program: ActiveProgram, today = todayLocalStr()) => {
  const db = getDatabase();
  const templateIds = db.getAllSync<any>('SELECT template_id FROM ProgramDay WHERE program_id = ? ORDER BY day_index;', [program.id]).map((r) => r.template_id);
  const next = addDaysToDateStr(program.endDate, 1);
  db.withTransactionSync(() => {
    schedule(program.id, templateIds, program.weekdays, next > today ? next : today, PLAN_WEEKS);
    db.runSync(
      `UPDATE PlannedSession SET week = week + ? WHERE program_id = ? AND scheduled_date > ?;`,
      [program.weeks, program.id, program.endDate]);
    db.runSync('UPDATE Program SET weeks = weeks + ? WHERE id = ?;', [PLAN_WEEKS, program.id]);
  });
};

export const activeProgram = (userId: number): ActiveProgram | null => {
  const r = getDatabase().getFirstSync<any>(
    `SELECT p.*, (SELECT MAX(MAX(scheduled_date), MAX(original_date)) FROM PlannedSession WHERE program_id = p.id) AS end_date
       FROM Program p WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1;`, [userId]);
  if (!r) return null;
  return {
    id: r.id, name: r.name, goal: r.goal, experience: r.experience, equipment: r.equipment,
    weekdays: r.weekdays.split(',').map(Number), weeks: r.weeks, startDate: r.start_date, endDate: r.end_date ?? r.start_date,
  };
};

export const plannedSessions = (programId: number, from?: string, to?: string, today = todayLocalStr()): PlannedSession[] =>
  getDatabase().getAllSync<any>(
    `SELECT ps.*, t.name,
            (SELECT count(*) FROM TemplateExercise te WHERE te.template_id = t.id) AS exercises,
            (SELECT group_concat(n, ', ') FROM (SELECT e.name AS n FROM TemplateExercise te JOIN Exercise e ON e.id = te.exercise_id
              WHERE te.template_id = t.id ORDER BY te.order_index)) AS exercise_names
       FROM PlannedSession ps JOIN WorkoutTemplate t ON t.id = ps.template_id
      WHERE ps.program_id = ? AND ps.scheduled_date BETWEEN ? AND ?
      ORDER BY ps.scheduled_date, ps.id;`,
    [programId, from ?? '0000-00-00', to ?? '9999-99-99'],
  ).map((r) => ({
    id: r.id, templateId: r.template_id, name: r.name, week: r.week, date: r.scheduled_date, originalDate: r.original_date,
    status: r.status === 'planned' && r.scheduled_date < today ? 'missed' : r.status,
    sessionId: r.session_id, exercises: r.exercises, exerciseNames: r.exercise_names ?? '',
  }));

/**
 * Moves a planned session to another day.
 *
 * Moving ahead of time changes the schedule itself, so the old day becomes rest and
 * the new one is expected. A day already missed stays missed on the calendar, and
 * the session done later is a make-up: that history is not rewritten.
 */
export const movePlannedSession = (id: number, to: string, today = todayLocalStr()) => {
  const db = getDatabase();
  const row = db.getFirstSync<any>('SELECT * FROM PlannedSession WHERE id = ?;', [id]);
  if (!row || to < today || row.scheduled_date === to) return;
  db.withTransactionSync(() => {
    db.runSync("UPDATE PlannedSession SET scheduled_date = ?, status = 'planned' WHERE id = ?;", [to, id]);
    if (row.scheduled_date < today) return;
    const setDay = (date: string, on: boolean) =>
      db.runSync('INSERT INTO ScheduleException (date, is_scheduled) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET is_scheduled = excluded.is_scheduled;', [date, on ? 1 : 0]);
    const stillBusy = db.getFirstSync('SELECT id FROM PlannedSession WHERE program_id = ? AND scheduled_date = ? AND id != ?;', [row.program_id, row.scheduled_date, id]);
    if (!stillBusy) setDay(row.scheduled_date, false);
    setDay(to, true);
  });
};

export const skipPlannedSession = (id: number) =>
  getDatabase().runSync("UPDATE PlannedSession SET status = 'skipped' WHERE id = ?;", [id]);

export const restorePlannedSession = (id: number) =>
  getDatabase().runSync("UPDATE PlannedSession SET status = 'planned' WHERE id = ? AND session_id IS NULL;", [id]);

/**
 * Re-spreads the sessions still ahead over a new set of weekdays. The number of days
 * is fixed by the plan's split, so only which days can change here.
 */
export const reschedulePlan = (program: ActiveProgram, weekdays: number[], today = todayLocalStr()) => {
  const db = getDatabase();
  const days = sortWeekdays(weekdays);
  if (days.length !== program.weekdays.length) return;
  const ahead = plannedSessions(program.id, today, undefined, today).filter((p) => p.status === 'planned');
  const dates: string[] = [];
  for (let d = today; dates.length < ahead.length; d = addDaysToDateStr(d, 1)) {
    if (days.includes(parseLocalDateStr(d).getDay())) dates.push(d);
  }
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM ScheduleException WHERE date >= ?;', [today]);
    ahead.forEach((p, i) => db.runSync('UPDATE PlannedSession SET scheduled_date = ?, original_date = ? WHERE id = ?;', [dates[i], dates[i], p.id]));
    db.getAllSync<any>('SELECT id FROM ProgramDay WHERE program_id = ? ORDER BY day_index;', [program.id])
      .forEach((r, i) => db.runSync('UPDATE ProgramDay SET weekday = ? WHERE id = ?;', [days[i], r.id]));
    db.runSync('UPDATE Program SET weekdays = ? WHERE id = ?;', [days.join(','), program.id]);
  });
};
