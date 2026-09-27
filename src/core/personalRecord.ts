import { toDisplayWeight } from '../utils/unitConversion';

/**
 * Whether a lift beats the standing record.
 *
 * Weights are stored in kilograms at full float precision, but the user only ever
 * sees and types them rounded to one decimal place in their own unit. Comparing
 * the raw floats therefore awards a record for a difference the user cannot see:
 * a stored 77.57 kg renders as "77.6", and when the set row seeds itself with that
 * displayed value and the user logs it unchanged, 77.6 > 77.57 registers as a new
 * personal record for repeating the same lift. Every repeat session inflated the
 * record slightly and reported a milestone that never happened.
 *
 * A record is therefore only a record when it is heavier *at the precision the
 * user works in*.
 *
 * @param candidateKg the heaviest completed set this session, in kilograms
 * @param previousKg the standing record in kilograms, or null when none exists
 * @param unit the user's display unit ('kgs' or 'lbs')
 */
export const isNewPersonalRecord = (
  candidateKg: number,
  previousKg: number | null | undefined,
  unit: string = 'kgs',
): boolean => {
  if (!(candidateKg > 0)) return false;
  if (previousKg === null || previousKg === undefined) return true;
  return toDisplayWeight(candidateKg, unit) > toDisplayWeight(previousKg, unit);
};
