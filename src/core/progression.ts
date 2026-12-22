/**
 * The progression engine: what to lift next, and why.
 *
 * The rules come from the FitConnect product plan:
 *   - target reps met in two sessions running  -> add load (upper +2.5 kg, lower +5 kg)
 *   - target missed in two sessions running    -> hold the weight
 *   - no progress for two weeks                -> plateau notice
 *   - plateau confirmed                        -> deload, 10% lighter for a week
 *
 * The plan left four things open. They are settled here, and tested:
 *   - "Target met" is every working set at the session's working weight reaching the
 *     top of its rep range. Landing inside the range is neither a hit nor a miss.
 *   - "Progress" is a new best estimated 1RM (best reps for unloaded movements), a new
 *     heaviest working weight, or more reps per set than before at that weight. The last
 *     two matter right after an increase: 42.5 kg x 10 estimates lower than 40 kg x 15,
 *     and without them a lifter adding a rep every session would be told to deload.
 *   - A plateau is confirmed by a fourth session without progress, or by two misses.
 *   - After four weeks away, the first session back is 10% lighter.
 *
 * The state is replayed from logged sessions every time rather than stored, so the
 * suggestion can never drift from the history it is meant to describe. Nothing here
 * writes to that history.
 */
import { estimateOneRepMax } from './oneRepMax';
import { toDatabaseWeight, toDisplayWeight } from '../utils/unitConversion';

export type ProgressionAction = 'baseline' | 'increase' | 'repeat' | 'hold' | 'deload' | 'resume' | 'ease_in';

export interface PerformedSet {
  /** Kilograms. */
  weight: number;
  reps: number;
}

export interface PerformedSession {
  /** ISO instant. */
  date: string;
  /** Working sets only: warm-ups and drop sets excluded. */
  sets: PerformedSet[];
  /** The rep range asked for on the day, e.g. "8-12" or "5". */
  targetReps?: string | null;
  targetSets?: number | null;
}

export interface LiftProfile {
  primaryMuscle: string;
  /** Holds such as planks, logged in seconds. */
  timed?: boolean;
}

export interface ProgressionSettings {
  unit: string;
  /** Load steps in the user's own unit. */
  upperStep: number;
  lowerStep: number;
}

export interface Recommendation {
  action: ProgressionAction;
  /** Kilograms. Null when there is no history to base a number on; 0 for unloaded movements. */
  weightKg: number | null;
  /** Reps to aim for in each set. */
  reps: number;
  /** Difference from the last working weight, in the user's unit. */
  change: number;
  previousWeightKg: number | null;
  /** One line a lifter can act on. */
  headline: string;
  /** The evidence behind it. */
  reason: string;
  plateau: boolean;
}

export const HITS_TO_INCREASE = 2;
export const MISSES_TO_HOLD = 2;
export const PLATEAU_DAYS = 14;
export const PLATEAU_MIN_SESSIONS = 3;
export const DELOAD_FACTOR = 0.9;
export const DELOAD_DAYS = 7;
export const LAYOFF_DAYS = 28;

const DAY_MS = 86400000;
const LOWER_BODY = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Lower Back', 'Full Body'];

export const isLowerBody = (primaryMuscle: string): boolean => LOWER_BODY.includes(primaryMuscle);

export const defaultSteps = (unit: string) =>
  unit === 'lbs' ? { upperStep: 5, lowerStep: 10 } : { upperStep: 2.5, lowerStep: 5 };

export interface RepRange {
  low: number;
  high: number;
}

export const parseRepRange = (text: string | null | undefined): RepRange | null => {
  const nums = (text ?? '').match(/\d+/g)?.map(Number).filter((n) => n > 0);
  if (!nums?.length) return null;
  return { low: Math.min(...nums.slice(0, 2)), high: Math.max(...nums.slice(0, 2)) };
};

/** The weight most sets were done at; the heavier one when it is a tie. */
export const workingWeightOf = (sets: PerformedSet[]): number => {
  // Grouped to 0.1 kg, but reported exactly: rounding here would turn 135 lb into 134.9.
  const groups = new Map<number, { weight: number; count: number }>();
  for (const { weight } of sets) {
    const key = Math.round(weight * 10);
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { weight, count: 1 });
  }
  let best = { weight: 0, count: 0 };
  for (const g of groups.values()) {
    if (g.count > best.count || (g.count === best.count && g.weight > best.weight)) best = g;
  }
  return best.weight;
};

const sameWeight = (a: number, b: number) => Math.abs(a - b) < 0.11;

const modeOf = (reps: number[]): number => {
  const counts = new Map<number, number>();
  for (const r of reps) counts.set(r, (counts.get(r) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
};

export type Verdict = 'hit' | 'within' | 'missed';

/** Judges one session's sets at its working weight against a rep range. */
export const judgeSession = (reps: number[], range: RepRange, targetSets?: number | null): Verdict => {
  if (reps.some((r) => r < range.low)) return 'missed';
  // Cutting a session short is not a failed lift, but it does not earn more load either.
  if (targetSets && reps.length < targetSets) return 'within';
  return reps.every((r) => r >= range.high) ? 'hit' : 'within';
};

interface Replay {
  weight: number;
  reps: number[];
  range: RepRange;
  hits: number;
  misses: number;
  best: number;
  /** Heaviest working weight so far, and the best average reps a set at it. */
  top: number;
  topReps: number;
  bestAt: number;
  sinceBest: number;
  lastAt: number;
  deloadFrom: number | null;
  deloadStart: number;
}

const isPlateau = (s: Replay) =>
  s.sinceBest >= PLATEAU_MIN_SESSIONS && s.lastAt - s.bestAt >= PLATEAU_DAYS * DAY_MS;

const plateauConfirmed = (s: Replay) =>
  isPlateau(s) && s.hits < HITS_TO_INCREASE && (s.sinceBest > PLATEAU_MIN_SESSIONS || s.misses >= MISSES_TO_HOLD);

const replay = (sessions: PerformedSession[], prescribed: RepRange | null): Replay | null => {
  let state: Replay | null = null;

  for (const session of sessions) {
    const sets = session.sets.filter((s) => s.reps > 0);
    if (sets.length === 0) continue;

    const at = Date.parse(session.date);
    const weight = workingWeightOf(sets);
    const reps = sets.filter((s) => sameWeight(s.weight, weight)).map((s) => s.reps);
    // Rounded, so float noise cannot pass for progress.
    const score =
      Math.round(Math.max(...sets.map((s) => (s.weight > 0 ? estimateOneRepMax(s.weight, s.reps) : s.reps))) * 10) / 10;

    const continues: boolean = state !== null && sameWeight(state.weight, weight);
    const explicit = parseRepRange(session.targetReps) ?? prescribed;
    // With no target set, the first session at a weight sets the standard for the next.
    const own = modeOf(reps);
    const range: RepRange = explicit ?? (continues && state ? state.range : { low: own, high: own });
    const verdict: Verdict = explicit || continues ? judgeSession(reps, range, session.targetSets) : 'hit';

    const average = reps.reduce((a, b) => a + b, 0) / reps.length;

    if (!state) {
      state = {
        weight, reps, range,
        hits: verdict === 'hit' ? 1 : 0,
        misses: verdict === 'missed' ? 1 : 0,
        best: score, top: weight, topReps: average, bestAt: at, sinceBest: 0, lastAt: at,
        deloadFrom: null, deloadStart: 0,
      };
      continue;
    }

    const tookDeload: boolean =
      state.deloadFrom === null && plateauConfirmed(state) && weight > 0 && weight <= state.weight * 0.95;
    const stillDeloading: boolean = state.deloadFrom !== null && weight <= state.deloadFrom * 0.95;

    if (tookDeload || stillDeloading) {
      state = {
        ...state,
        deloadFrom: tookDeload ? state.weight : state.deloadFrom,
        deloadStart: tookDeload ? at : state.deloadStart,
        weight, reps, range, hits: 0, misses: 0, lastAt: at,
      };
      continue;
    }

    const returning: boolean = state.deloadFrom !== null;
    const atTop: boolean = sameWeight(weight, state.top);
    const heavier: boolean = !atTop && weight > state.top;
    const improved: boolean = score > state.best || heavier || (atTop && average > state.topReps);
    state = {
      weight, reps, range,
      hits: verdict === 'hit' ? (continues ? state.hits : 0) + 1 : 0,
      misses: verdict === 'missed' ? (continues ? state.misses : 0) + 1 : 0,
      best: Math.max(score, state.best),
      top: heavier ? weight : state.top,
      topReps: heavier ? average : atTop ? Math.max(average, state.topReps) : state.topReps,
      bestAt: improved || returning ? at : state.bestAt,
      sinceBest: improved || returning ? 0 : state.sinceBest + 1,
      lastAt: at,
      deloadFrom: null,
      deloadStart: 0,
    };
  }

  return state;
};

/**
 * The sessions that say something about the coming one. A plan often trains a lift twice
 * a week, heavy for 6-10 and lighter for 8-12. Ten reps passes the first and not the
 * second, so judged together neither day could ever pass twice running. Each range keeps
 * its own count; sessions logged without a target belong to both.
 */
const relevantTo = (sessions: PerformedSession[], prescribed: RepRange | null): PerformedSession[] => {
  if (!prescribed) return sessions;
  const ranges = sessions.map((s) => parseRepRange(s.targetReps));
  const same = (r: RepRange | null) => !!r && r.low === prescribed.low && r.high === prescribed.high;
  return ranges.some(same) ? sessions.filter((_, i) => !ranges[i] || same(ranges[i])) : sessions;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The suggestion for the next session of one exercise.
 *
 * `sessions` is oldest first. `prescribed` is the range the coming session asks for;
 * without one, the lifter's own last session sets the standard.
 */
export const recommend = (
  sessions: PerformedSession[],
  lift: LiftProfile,
  settings: ProgressionSettings,
  options: { prescribed?: string | null; now?: number } = {},
): Recommendation => {
  const now = options.now ?? Date.now();
  const prescribed = parseRepRange(options.prescribed);
  const state = replay(relevantTo(sessions, prescribed), prescribed);
  const unitLabel = settings.unit === 'lbs' ? 'lb' : 'kg';
  const count = lift.timed ? 'seconds' : 'reps';

  if (!state) {
    const range = prescribed ?? (lift.timed ? { low: 20, high: 40 } : { low: 8, high: 12 });
    return {
      action: 'baseline', weightKg: null, reps: range.low, change: 0, previousWeightKg: null, plateau: false,
      headline: 'Set your starting point',
      reason: lift.timed
        ? `First time logging this. Hold for as long as your form stays clean, up to ${range.high} seconds.`
        : `First time logging this. Pick a weight you could lift for about ${range.high + 2} clean reps and stop at ${range.high}.`,
    };
  }

  const range = prescribed ?? state.range;
  const loaded = state.weight > 0;
  const shown = toDisplayWeight(state.weight, settings.unit);
  const show = (kg: number) => `${toDisplayWeight(kg, settings.unit)} ${unitLabel}`;
  const lighter = (kg: number) =>
    toDatabaseWeight(Math.round(toDisplayWeight(kg, settings.unit) * DELOAD_FACTOR * 2) / 2, settings.unit);
  const plateau = isPlateau(state);

  const build = (
    action: ProgressionAction, weightKg: number, reps: number, headline: string, reason: string,
  ): Recommendation => ({
    action, weightKg, reps, headline, reason, plateau, previousWeightKg: state.weight,
    change: Math.round((toDisplayWeight(weightKg, settings.unit) - shown) * 10) / 10,
  });

  // Time away from the lift itself, whichever range it was last trained in.
  const lastAt = Math.max(state.lastAt, ...sessions.filter((s) => s.sets.length > 0).map((s) => Date.parse(s.date)));
  const daysAway = Math.floor((now - lastAt) / DAY_MS);
  if (daysAway >= LAYOFF_DAYS && loaded) {
    const from = state.deloadFrom ?? state.weight;
    return build('ease_in', lighter(from), range.low, `Ease back in at ${show(lighter(from))}`,
      `It has been ${plural(Math.floor(daysAway / 7), 'week')} since you last did this at ${show(from)}. Start 10% lighter and build back.`);
  }

  if (state.deloadFrom !== null) {
    if (now - state.deloadStart < DELOAD_DAYS * DAY_MS) {
      const w = lighter(state.deloadFrom);
      return build('deload', w, range.low, `Stay light at ${show(w)}`,
        `You are in a deload week, 10% under ${show(state.deloadFrom)}. Leave a few reps in reserve on every set.`);
    }
    return build('resume', state.deloadFrom, range.low, `Return to ${show(state.deloadFrom)}`,
      `Your deload week is done. Go back to the weight you were stuck at.`);
  }

  if (state.hits >= HITS_TO_INCREASE) {
    const standard = state.range.high;
    if (!loaded) {
      const step = lift.timed ? 5 : 1;
      const next = Math.max(standard, Math.min(...state.reps)) + step;
      return build('increase', 0, next, `Aim for ${next} ${count} a set`,
        `You reached ${standard} ${count} on every set in your last ${state.hits} sessions.` +
          (!lift.timed && next > 20 ? ' You could also move to a harder variation or add weight.' : ''));
    }
    const lower = isLowerBody(lift.primaryMuscle);
    const step = lower ? settings.lowerStep : settings.upperStep;
    const next = toDatabaseWeight(Math.round((shown + step) * 10) / 10, settings.unit);
    return build('increase', next, range.low, `Go up to ${show(next)}`,
      `You hit ${standard} reps on every set at ${show(state.weight)} in your last ${state.hits} sessions. ` +
        `${lower ? 'Lower-body' : 'Upper-body'} lifts go up ${step} ${unitLabel} at a time.`);
  }

  const weeksStuck = Math.floor((state.lastAt - state.bestAt) / (7 * DAY_MS));

  if (plateauConfirmed(state) && loaded) {
    const w = lighter(state.weight);
    return build('deload', w, range.low, `Deload to ${show(w)} for a week`,
      `No new best in ${plural(state.sinceBest, 'session')} over ${plural(weeksStuck, 'week')}. A week at 10% less lets you recover, then you return to ${show(state.weight)}.`);
  }

  const at = loaded ? ` at ${show(state.weight)}` : '';
  const stuck = !plateau
    ? ''
    : ` This has not improved in ${plural(weeksStuck, 'week')}` +
      (loaded ? ', so one more flat session will trigger a deload.' : '. A harder variation or added weight would help.');

  if (state.misses >= MISSES_TO_HOLD) {
    return build('hold', state.weight, range.low, loaded ? `Hold at ${show(state.weight)}` : `Hold at ${range.low} ${count}`,
      `You came in under ${state.range.low} ${count}${at} in your last ${state.misses} sessions. Keep it the same until every set is there.${stuck}`);
  }

  const lowest = Math.min(...state.reps);
  if (state.hits === 1) {
    return build('repeat', state.weight, state.range.high, loaded ? `Repeat ${show(state.weight)}` : `Repeat ${state.range.high} ${count}`,
      `You hit ${state.range.high} ${count} on every set${at}. Do it once more and you move up.${stuck}`);
  }
  if (state.misses === 1) {
    return build('repeat', state.weight, range.low, loaded ? `Repeat ${show(state.weight)}` : `Repeat ${range.low} ${count}`,
      `One set fell to ${lowest} last time${at}. Aim for at least ${range.low} on all of them.${stuck}`);
  }
  const aim = Math.min(range.high, Math.max(range.low, lowest + (lift.timed ? 5 : 1)));
  return build('repeat', state.weight, aim, loaded ? `Stay at ${show(state.weight)}, aim for ${aim}` : `Aim for ${aim} ${count} a set`,
    `Your lowest set was ${lowest}${at}. Reach ${range.high} on every set in two sessions running to move up.${stuck}`);
};

/** Whether what was lifted matches what was suggested, to the precision the user sees. */
export const followedSuggestion = (rec: Recommendation, sets: PerformedSet[], unit: string): boolean => {
  if (rec.weightKg === null || sets.length === 0) return false;
  const lifted = toDisplayWeight(workingWeightOf(sets), unit);
  return Math.abs(lifted - toDisplayWeight(rec.weightKg, unit)) < 0.6;
};
