/**
 * Builds a four-week training plan from a goal, an experience level, training days
 * and available equipment. Pure and deterministic: the same answers always give the
 * same plan, so it can be previewed before it is saved.
 */
import type { ExerciseSeed } from '../database/catalog';
import type { ExperienceLevel } from './WorkoutBuilderEngine';
import { matchesEquipment } from './equipmentFilter';
import { isTimedExercise } from './timedExercises';
import { addDaysToDateStr, parseLocalDateStr } from '../utils/dateUtils';

export type TrainingGoal = 'Strength' | 'Muscle Gain' | 'General Fitness';
export const GOALS: { value: TrainingGoal; detail: string }[] = [
  { value: 'Strength', detail: 'Heavy compound lifts, low reps, long rests' },
  { value: 'Muscle Gain', detail: 'Moderate loads, more sets, 6 to 15 reps' },
  { value: 'General Fitness', detail: 'Balanced full-body work, shorter sessions' },
];

export type EquipmentAccess = 'Full Gym' | 'Dumbbells' | 'Bodyweight';
export const EQUIPMENT_ACCESS: { value: EquipmentAccess; detail: string; categories: string[] }[] = [
  { value: 'Full Gym', detail: 'Barbells, machines and cables', categories: ['Full Gym'] },
  { value: 'Dumbbells', detail: 'Dumbbells or kettlebells at home', categories: ['Dumbbell', 'Kettlebell'] },
  { value: 'Bodyweight', detail: 'No equipment', categories: ['Bodyweight'] },
];

export const PLAN_WEEKS = 4;
export const MIN_DAYS = 2;
export const MAX_DAYS = 6;

export interface PlanInput {
  goal: TrainingGoal;
  experience: ExperienceLevel;
  /** 0 = Sunday, matching Date.getDay(). */
  weekdays: number[];
  equipment: EquipmentAccess;
}

export interface PlannedExercise {
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
}

export interface PlanDay {
  name: string;
  focus: string;
  weekday: number;
  exercises: PlannedExercise[];
}

export interface TrainingPlan {
  name: string;
  weeks: number;
  days: PlanDay[];
}

/** Each movement lists real catalogue exercises, best first. */
const MOVEMENTS = {
  squat: ['Barbell Back Squat', 'Leg Press', 'Goblet Squat', 'Bulgarian Split Squat', 'Bodyweight Squat'],
  squat2: ['Front Squat', 'Leg Press', 'Goblet Squat', 'Bulgarian Split Squat', 'Step-Up'],
  hinge: ['Romanian Deadlift', 'Kettlebell Swing', 'Hyperextension', 'Glute Bridge'],
  deadlift: ['Conventional Deadlift', 'Romanian Deadlift', 'Kettlebell Swing', 'Glute Bridge'],
  hPush: ['Barbell Bench Press', 'Chest Press Machine', 'Incline Dumbbell Press', 'Push-Up'],
  inclinePush: ['Incline Barbell Press', 'Incline Dumbbell Press', 'Decline Push-Up', 'Knee Push-Up'],
  vPush: ['Barbell Military Press', 'Dumbbell Shoulder Press', 'Arnold Press', 'Decline Push-Up'],
  hPull: ['Barbell Row', 'Seated Cable Row', 'Single-Arm DB Row', 'Superman Hold'],
  hPull2: ['Seated Cable Row', 'T-Bar Row', 'Single-Arm DB Row', 'Superman Hold'],
  vPull: ['Pull-Up', 'Lat Pulldown', 'Single-Arm DB Row', 'Chin-Up'],
  lunge: ['Bulgarian Split Squat', 'Weighted Walking Lunge', 'Reverse Lunge', 'Step-Up'],
  hamstring: ['Leg Curl Machine', 'Single Leg Deadlift', 'Nordic Curl', 'Glute Bridge'],
  glute: ['Barbell Hip Thrust', 'Glute Bridge'],
  calf: ['Seated Calf Raise', 'Calf Raise'],
  biceps: ['Dumbbell Bicep Curl', 'Hammer Curl', 'Preacher Curl', 'Chin-Up'],
  biceps2: ['Hammer Curl', 'Preacher Curl', 'Concentration Curl'],
  triceps: ['Tricep Pushdown', 'Skull Crusher', 'Dips'],
  sideDelt: ['Lateral Raise'],
  rearDelt: ['Face Pull', 'Reverse Flye'],
  chestIso: ['Cable Flye'],
  core: ['Hanging Knee Raise', 'Plank', 'Dead Bug'],
  core2: ['Cable Woodchop', 'Side Plank', 'Bird Dog'],
} as const;

type Movement = keyof typeof MOVEMENTS;
type Role = 'main' | 'secondary' | 'accessory';
type Slot = [Movement, Role];

interface DayShape {
  name: string;
  focus: string;
  slots: Slot[];
}

const FULL_A: DayShape = { name: 'Full Body A', focus: 'Squat, press, row', slots: [['squat', 'main'], ['hPush', 'main'], ['hPull', 'secondary'], ['sideDelt', 'accessory'], ['core', 'accessory']] };
const FULL_B: DayShape = { name: 'Full Body B', focus: 'Hinge, overhead, pull', slots: [['deadlift', 'main'], ['vPush', 'main'], ['vPull', 'secondary'], ['lunge', 'accessory'], ['core2', 'accessory']] };
const FULL_C: DayShape = { name: 'Full Body C', focus: 'Squat, incline, arms', slots: [['squat2', 'main'], ['inclinePush', 'secondary'], ['hPull2', 'secondary'], ['biceps', 'accessory'], ['triceps', 'accessory']] };
const UPPER_A: DayShape = { name: 'Upper A', focus: 'Bench and row', slots: [['hPush', 'main'], ['hPull', 'main'], ['vPush', 'secondary'], ['vPull', 'secondary'], ['triceps', 'accessory'], ['biceps', 'accessory']] };
const LOWER_A: DayShape = { name: 'Lower A', focus: 'Squat', slots: [['squat', 'main'], ['hinge', 'secondary'], ['lunge', 'accessory'], ['calf', 'accessory'], ['core', 'accessory']] };
const UPPER_B: DayShape = { name: 'Upper B', focus: 'Overhead and pull', slots: [['vPush', 'main'], ['vPull', 'main'], ['inclinePush', 'secondary'], ['hPull2', 'secondary'], ['sideDelt', 'accessory'], ['rearDelt', 'accessory']] };
const LOWER_B: DayShape = { name: 'Lower B', focus: 'Deadlift', slots: [['deadlift', 'main'], ['squat2', 'secondary'], ['hamstring', 'accessory'], ['calf', 'accessory'], ['core2', 'accessory']] };
const PUSH: DayShape = { name: 'Push', focus: 'Chest, shoulders, triceps', slots: [['hPush', 'main'], ['vPush', 'secondary'], ['inclinePush', 'secondary'], ['sideDelt', 'accessory'], ['triceps', 'accessory']] };
const PULL: DayShape = { name: 'Pull', focus: 'Back and biceps', slots: [['vPull', 'main'], ['hPull', 'main'], ['hPull2', 'secondary'], ['rearDelt', 'accessory'], ['biceps', 'accessory'], ['biceps2', 'accessory']] };
const LEGS: DayShape = { name: 'Legs', focus: 'Quads, hamstrings, glutes', slots: [['squat', 'main'], ['hinge', 'secondary'], ['lunge', 'accessory'], ['hamstring', 'accessory'], ['calf', 'accessory']] };
const PUSH_B: DayShape = { name: 'Push B', focus: 'Overhead first', slots: [['vPush', 'main'], ['inclinePush', 'secondary'], ['chestIso', 'accessory'], ['sideDelt', 'accessory'], ['triceps', 'accessory']] };
const PULL_B: DayShape = { name: 'Pull B', focus: 'Rows first', slots: [['hPull', 'main'], ['vPull', 'secondary'], ['rearDelt', 'accessory'], ['biceps2', 'accessory'], ['core', 'accessory']] };
const LEGS_B: DayShape = { name: 'Legs B', focus: 'Hinge first', slots: [['deadlift', 'main'], ['squat2', 'secondary'], ['glute', 'accessory'], ['calf', 'accessory'], ['core2', 'accessory']] };

const splitFor = (days: number, goal: TrainingGoal, experience: ExperienceLevel): DayShape[] => {
  switch (days) {
    case 2: return [FULL_A, FULL_B];
    case 3: return goal === 'Muscle Gain' && experience !== 'Beginner' ? [PUSH, PULL, LEGS] : [FULL_A, FULL_B, FULL_C];
    case 4: return [UPPER_A, LOWER_A, UPPER_B, LOWER_B];
    case 5: return [UPPER_A, LOWER_A, PUSH, PULL, LEGS_B];
    default: return [PUSH, PULL, LEGS, PUSH_B, PULL_B, LEGS_B];
  }
};

const SPLIT_NAME: Record<number, string> = { 2: 'Full Body', 3: 'Full Body', 4: 'Upper / Lower', 5: 'Hybrid Split', 6: 'Push Pull Legs' };

const PRESCRIPTION: Record<TrainingGoal, Record<Role, Omit<PlannedExercise, 'name'>>> = {
  Strength: {
    main: { sets: 5, reps: '5', restSeconds: 180 },
    secondary: { sets: 3, reps: '6-8', restSeconds: 120 },
    accessory: { sets: 3, reps: '8-12', restSeconds: 75 },
  },
  'Muscle Gain': {
    main: { sets: 4, reps: '6-10', restSeconds: 120 },
    secondary: { sets: 3, reps: '8-12', restSeconds: 90 },
    accessory: { sets: 3, reps: '10-15', restSeconds: 60 },
  },
  'General Fitness': {
    main: { sets: 3, reps: '8-12', restSeconds: 90 },
    secondary: { sets: 3, reps: '10-12', restSeconds: 75 },
    accessory: { sets: 2, reps: '12-15', restSeconds: 60 },
  },
};

const RANK: Record<string, number> = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 };

const prescriptionFor = (input: PlanInput, role: Role, ex: ExerciseSeed): Omit<PlannedExercise, 'name'> => {
  const base = { ...PRESCRIPTION[input.goal][role] };
  if (input.experience === 'Beginner') {
    base.sets = Math.min(base.sets, 3);
    // Beginners building muscle start with lighter main lifts while they learn them.
    if (input.goal === 'Muscle Gain' && role === 'main') base.reps = '8-12';
  } else if ((input.experience === 'Advanced' || input.experience === 'Expert') && role !== 'accessory') {
    base.sets += 1;
  }
  if (isTimedExercise(ex.name)) return { ...base, reps: '30-60', restSeconds: 60 };
  // A set of five push-ups is not strength work; unloaded movements progress by reps.
  if (ex.equipment === 'Bodyweight' && base.reps === '5') return { ...base, reps: '6-12', restSeconds: 120 };
  return base;
};

const exerciseFor = (
  movement: Movement, role: Role, input: PlanInput, catalog: Map<string, ExerciseSeed>, used: Set<string>,
): ExerciseSeed | null => {
  const kit = EQUIPMENT_ACCESS.find((e) => e.value === input.equipment)?.categories ?? ['Full Gym'];
  // A strength plan is built on the barbell lifts, so its main work may sit one level up.
  const ceiling = RANK[input.experience] + (input.goal === 'Strength' && role === 'main' ? 1 : 0);
  const options = MOVEMENTS[movement]
    .map((name) => catalog.get(name))
    .filter((ex): ex is ExerciseSeed => !!ex && !used.has(ex.name) && matchesEquipment(ex.equipment, kit));
  return options.find((ex) => (RANK[ex.level] ?? 0) <= ceiling)
    ?? [...options].sort((a, b) => (RANK[a.level] ?? 0) - (RANK[b.level] ?? 0))[0]
    ?? null;
};

/** Monday-first order, which is how weeks read everywhere in the app. */
export const sortWeekdays = (days: number[]): number[] =>
  [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));

export const defaultWeekdays = (days: number): number[] =>
  ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] })[days] ?? [1, 3, 5];

export const buildPlan = (input: PlanInput, exercises: ExerciseSeed[]): TrainingPlan => {
  const catalog = new Map(exercises.map((e) => [e.name, e]));
  const weekdays = sortWeekdays(input.weekdays);
  if (weekdays.length < MIN_DAYS || weekdays.length > MAX_DAYS) {
    throw new Error(`A plan needs ${MIN_DAYS} to ${MAX_DAYS} training days.`);
  }
  const shapes = splitFor(weekdays.length, input.goal, input.experience);
  const split = shapes[0] === PUSH ? 'Push Pull Legs' : SPLIT_NAME[weekdays.length];

  return {
    name: `${input.goal} ${split}`,
    weeks: PLAN_WEEKS,
    days: shapes.map((shape, i) => {
      const used = new Set<string>();
      const chosen: PlannedExercise[] = [];
      for (const [movement, role] of shape.slots) {
        const ex = exerciseFor(movement, role, input, catalog, used);
        if (!ex) continue;
        used.add(ex.name);
        chosen.push({ name: ex.name, ...prescriptionFor(input, role, ex) });
      }
      return { name: shape.name, focus: shape.focus, weekday: weekdays[i], exercises: chosen };
    }),
  };
};

/** Rough session length: work plus the rest between sets. */
export const estimateMinutes = (exercises: { sets?: number | null; restSeconds?: number | null }[]): number => {
  const seconds = exercises.reduce((sum, e) => sum + (e.sets ?? 3) * (40 + (e.restSeconds ?? 60)), 0);
  return Math.max(10, Math.round(seconds / 300) * 5);
};

/** Every date the plan covers, starting on the first training day on or after `start`. */
export const planDates = (weekdays: number[], start: string, weeks = PLAN_WEEKS): { date: string; week: number; dayIndex: number }[] => {
  const order = sortWeekdays(weekdays);
  const out: { date: string; week: number; dayIndex: number }[] = [];
  const total = order.length * weeks;
  for (let i = 0, cursor = start; out.length < total && i < weeks * 7 + 7; i++, cursor = addDaysToDateStr(cursor, 1)) {
    const dayIndex = order.indexOf(parseLocalDateStr(cursor).getDay());
    if (dayIndex >= 0) out.push({ date: cursor, week: Math.floor(out.length / order.length) + 1, dayIndex });
  }
  return out;
};

/** The six ready-made programmes. Each is a preset for the same builder, so all stay consistent. */
export const PROGRAMMES: { id: string; name: string; summary: string; level: 'Beginner' | 'Intermediate'; goal: TrainingGoal; days: number }[] = [
  { id: 'foundation', name: 'Foundation', summary: 'Learn the main movements with three full-body days.', level: 'Beginner', goal: 'General Fitness', days: 3 },
  { id: 'first-strength', name: 'First Strength', summary: 'Barbell basics in sets of five.', level: 'Beginner', goal: 'Strength', days: 3 },
  { id: 'first-muscle', name: 'First Muscle', summary: 'Four shorter days split between upper and lower body.', level: 'Beginner', goal: 'Muscle Gain', days: 4 },
  { id: 'strength-4', name: 'Strength Four', summary: 'Two heavy upper days, two heavy lower days.', level: 'Intermediate', goal: 'Strength', days: 4 },
  { id: 'hypertrophy-5', name: 'Hypertrophy Five', summary: 'Five days with each muscle trained about twice.', level: 'Intermediate', goal: 'Muscle Gain', days: 5 },
  { id: 'ppl-6', name: 'Push Pull Legs', summary: 'Six days for lifters who recover well.', level: 'Intermediate', goal: 'Muscle Gain', days: 6 },
];
