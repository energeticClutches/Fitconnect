/**
 * Estimated one-rep max and personal-record detection.
 *
 * The app previously ranked records by absolute weight alone, so a single ugly
 * rep at 100 kg outranked ten clean reps at 95 kg for ever and could only be
 * beaten by adding weight. That is not how lifters (or Strong/Hevy) think about
 * progress: 95 x 10 is the better set by any strength standard.
 *
 * Two kinds of record are tracked, matching the convention users expect:
 *   - a *rep PR*: the heaviest weight ever lifted for a given rep count;
 *   - an *estimated 1RM PR*: the best single-set strength estimate overall.
 * Either one improving counts as a PR, which is what makes the record feel
 * reachable at every rep range rather than only at the user's heaviest single.
 */

/** A set that could qualify as a record. Weights are always kilograms here. */
export interface PrCandidate {
  weight: number;
  reps: number;
}

export type PrKind = 'first' | 'rep' | 'e1rm';

export interface PrResult {
  weight: number;
  reps: number;
  e1rm: number;
  kind: PrKind;
}

/**
 * Epley: 1RM = w x (1 + reps/30), which collapses to the weight itself at a
 * single rep.
 *
 * Epley rather than Brzycki because it stays monotonic as reps climb, so adding
 * a rep at the same weight always registers as progress. Above about 12 reps
 * every formula of this shape drifts into fantasy, so the estimate is capped
 * there: a 20-rep set should not be allowed to mint a 1RM record the user
 * cannot actually lift. The set still counts as a rep PR at 20 reps.
 */
export const E1RM_REP_LIMIT = 12;

export const estimateOneRepMax = (weight: number, reps: number): number => {
  if (!(weight > 0) || !(reps > 0) || !Number.isFinite(weight) || !Number.isFinite(reps)) {
    return 0;
  }
  const countedReps = Math.min(reps, E1RM_REP_LIMIT);
  return weight * (1 + countedReps / 30);
};

/** Best previous weight at exactly [reps], or 0 if the user has never done that many. */
const bestAtReps = (history: PrCandidate[], reps: number, q: Quantize): number =>
  history.reduce((best, r) => (r.reps === reps && q(r.weight) > best ? q(r.weight) : best), 0);

/** Best previous estimated 1RM across every recorded set. */
export const bestEstimatedOneRepMax = (
  history: PrCandidate[],
  q: Quantize = identity,
): number => history.reduce((best, r) => Math.max(best, estimateOneRepMax(q(r.weight), r.reps)), 0);

/**
 * Maps a stored weight to the precision the user actually sees.
 *
 * Weights are stored in kilograms at full float precision but are only ever
 * shown and typed rounded to one decimal place in the user's own unit.
 * Comparing raw floats awarded a record for a difference nobody could see: a
 * stored 77.57 kg renders as "77.6", and when a set row seeded itself with that
 * displayed value and the user logged it unchanged, 77.6 > 77.57 registered as
 * a new record for repeating the same lift -- ratcheting the stored record up
 * slightly every session and reporting a milestone that never happened.
 *
 * Passing the display conversion in here means both the rep comparison and the
 * strength comparison are made at the precision the user works in.
 */
export type Quantize = (weightKg: number) => number;

const identity: Quantize = w => w;

/**
 * The single best record a session produced for one exercise, or null.
 *
 * Every working set is considered, not just the heaviest: at 5 reps a lifter's
 * top set is often not the one that beats a standing record set at 10.
 *
 * Ties never count. Repeating a previous best is not a new record, and awarding
 * one would hand the user a "PR" every time they simply trained as usual.
 *
 * Weights in and out are stored units (kilograms); [quantize] affects only how
 * candidates are compared, never what is reported back for storage.
 */
export const findSessionPr = (
  sets: PrCandidate[],
  history: PrCandidate[],
  options: { quantize?: Quantize } = {},
): PrResult | null => {
  const q = options.quantize ?? identity;
  const valid = sets.filter(s => q(s.weight) > 0 && s.reps > 0);
  if (valid.length === 0) return null;

  const priorBestE1rm = bestEstimatedOneRepMax(history, q);
  const isFirstEver = history.length === 0;

  let winner: PrResult | null = null;

  for (const s of valid) {
    // Compared at display precision, reported at storage precision.
    const comparableE1rm = estimateOneRepMax(q(s.weight), s.reps);

    let kind: PrKind | null = null;
    if (isFirstEver) kind = 'first';
    else if (comparableE1rm > priorBestE1rm) kind = 'e1rm';
    else if (q(s.weight) > bestAtReps(history, s.reps, q)) kind = 'rep';

    if (!kind) continue;

    // Rank competing records within the session by strength estimate, so the
    // headline PR is the most impressive set rather than whichever came first.
    if (!winner || comparableE1rm > estimateOneRepMax(q(winner.weight), winner.reps)) {
      winner = {
        weight: s.weight,
        reps: s.reps,
        e1rm: estimateOneRepMax(s.weight, s.reps),
        kind,
      };
    }
  }

  return winner;
};
