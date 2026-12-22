/** Isometric holds. Their "reps" column has always been used for seconds; this lets the app say so. */
const TIMED = new Set([
  'Plank', 'Side Plank', 'Superman Hold', 'Wall Sit', 'Front Lever', 'Back Lever', 'Human Flag',
]);

export const isTimedExercise = (name: string): boolean => TIMED.has(name);
