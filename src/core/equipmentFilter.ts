/**
 * Equipment availability rules for the Smart Workout Builder.
 *
 * Kept free of database/Expo imports so the filtering rules can be tested directly.
 */

/**
 * Categories the user can pick in the builder.
 *
 * 'Other' covers specialty kit the catalog cannot label more precisely: strongman
 * implements (Atlas Stone, Tire Flip, Yoke Walk, Log Press), rings, GHD benches and
 * weighted-bodyweight variants such as Weighted Pull-Up.
 */
export const EQUIPMENT_OPTIONS = [
  'Full Gym',
  'Bodyweight',
  'Dumbbell',
  'Barbell',
  'Machine',
  'Cable',
  'Bands',
  'Kettlebell',
  'Olympic',
  'Other',
];

/**
 * Whether an exercise is performable with the equipment the user selected.
 *
 * "Full Gym" means everything. Bodyweight is otherwise always available: it requires
 * no kit, and keeping it in guarantees the candidate pool is never empty whatever the
 * user picked.
 *
 * 'Other' used to be unconditionally available in the same way, which was wrong --
 * it is the strongman/specialty bucket, so a bodyweight-only user could be handed a
 * Tire Flip or an Atlas Stone Lift. It is now opt-in like every other category.
 */
export const matchesEquipment = (
  exerciseEquipment: string | null | undefined,
  selected: string[]
): boolean => {
  if (selected.includes('Full Gym')) return true;

  const equipment = exerciseEquipment ?? '';
  if (equipment === 'Bodyweight') return true;

  return selected.includes(equipment);
};
