/**
 * Movement-pattern key used to avoid stacking near-identical lifts in one workout.
 *
 * The FIRST word of an exercise name is almost always the equipment
 * ("Barbell Bench Press", "Barbell Row", "Barbell Back Squat"), so keying on it --
 * as this previously did -- collapsed every barbell lift into a single pattern and
 * allowed at most one barbell exercise per generated workout. The trailing words
 * carry the movement, so "bench press" / "barbell row" / "back squat" stay distinct
 * while genuine variants ("Competition Bench Press") still dedupe against each other.
 */
export const movementPatternOf = (name: string): string => {
  const words = name.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length >= 2 ? words.slice(-2).join(' ') : words.join(' ');
};
