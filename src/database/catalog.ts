/**
 * Static seed data for the local exercise catalog and the starter workout templates.
 *
 * Kept free of any Expo/native imports so it can be exercised directly by the
 * test suite -- the starter templates previously shipped empty because their
 * exercise names had drifted from the catalog, and that class of mismatch is
 * only catchable if both halves can be loaded and compared.
 */

export interface ExerciseSeed {
  name: string;
  category: string;
  icon_name: string;
  level: string;
  equipment: string;
}

export interface TemplateSeed {
  name: string;
  description: string;
  category: string;
  exercises: string[];
}

/**
 * `category` is an ordered, comma-separated muscle list ("Chest, Triceps, Shoulders").
 * The two analysis columns are derived from it rather than stored by hand.
 */
export const muscleSegments = (category: string): string[] =>
  category.split(',').map(s => s.trim()).filter(Boolean);

/** The first listed muscle is treated as the primary mover. */
export const primaryMuscleOf = (category: string): string => muscleSegments(category)[0] || '';

/** Every muscle after the primary mover, in the catalogue's order. */
export const secondaryMusclesOf = (category: string): string =>
  muscleSegments(category).slice(1).join(', ');

/** An exercise spanning more than one muscle group is treated as a compound lift. */
export const compoundIsolationOf = (category: string): 'Compound' | 'Isolation' =>
  muscleSegments(category).length > 1 ? 'Compound' : 'Isolation';

export const comprehensiveExercises: ExerciseSeed[] = [
    { name: 'Push-Up', category: 'Chest, Triceps, Shoulders', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Knee Push-Up', category: 'Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Bodyweight Squat', category: 'Quads, Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Glute Bridge', category: 'Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Plank', category: 'Core', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Side Plank', category: 'Core, Obliques', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Superman Hold', category: 'Lower Back, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Bird Dog', category: 'Core, Lower Back', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Dead Bug', category: 'Core', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Wall Sit', category: 'Quads, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Jumping Jacks', category: 'Full Body', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Step-Up', category: 'Quads, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Reverse Lunge', category: 'Quads, Glutes, Hamstrings', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Calf Raise', category: 'Calves', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Dumbbell Bicep Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
    { name: 'Hammer Curl', category: 'Biceps, Forearms', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
    { name: 'Dumbbell Shoulder Press', category: 'Shoulders', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
    { name: 'Lateral Raise', category: 'Shoulders', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
    { name: 'Single-Arm DB Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Dumbbell' },
    { name: 'Chest Press Machine', category: 'Chest, Triceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
    { name: 'Lat Pulldown', category: 'Upper Back, Biceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
    { name: 'Seated Cable Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
    { name: 'Tricep Pushdown', category: 'Triceps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
    { name: 'Leg Press', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
    { name: 'Leg Curl Machine', category: 'Hamstrings', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
    { name: 'Seated Calf Raise', category: 'Calves', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Machine' },
    { name: 'Hyperextension', category: 'Lower Back, Glutes', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Face Pull', category: 'Rear Delts, Traps', icon_name: 'fitness-center', level: 'Beginner', equipment: 'Cable' },
    { name: 'Mountain Climbers', category: 'Core, Full Body', icon_name: 'sports-gymnastics', level: 'Beginner', equipment: 'Bodyweight' },
    { name: 'Band Hip Circle', category: 'Glutes', icon_name: 'line-weight', level: 'Beginner', equipment: 'Bands' },
    { name: 'Barbell Bench Press', category: 'Chest, Triceps, Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Incline Dumbbell Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Decline Push-Up', category: 'Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Pull-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Chin-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Barbell Back Squat', category: 'Quads, Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Romanian Deadlift', category: 'Hamstrings, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Dips', category: 'Triceps, Chest', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Arnold Press', category: 'Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Barbell Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'T-Bar Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Cable Flye', category: 'Chest', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Cable' },
    { name: 'Preacher Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Skull Crusher', category: 'Triceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Barbell Military Press', category: 'Shoulders, Triceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Front Raise', category: 'Shoulders', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Reverse Flye', category: 'Rear Delts', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Bulgarian Split Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Weighted Walking Lunge', category: 'Quads, Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Barbell Hip Thrust', category: 'Glutes, Hamstrings', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Box Jump', category: 'Quads, Calves', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Hanging Knee Raise', category: 'Core', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Russian Twist', category: 'Core, Obliques', icon_name: 'sports-gymnastics', level: 'Intermediate', equipment: 'Bodyweight' },
    { name: 'Cable Woodchop', category: 'Core, Obliques', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Cable' },
    { name: 'Battle Ropes', category: 'Full Body', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Other' },
    { name: 'Kettlebell Swing', category: 'Glutes, Hamstrings, Core', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Kettlebell' },
    { name: 'Goblet Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Kettlebell' },
    { name: 'Concentration Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Dumbbell' },
    { name: 'Close Grip Bench Press', category: 'Triceps, Chest', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Z-Press', category: 'Shoulders, Core', icon_name: 'fitness-center', level: 'Intermediate', equipment: 'Barbell' },
    { name: 'Conventional Deadlift', category: 'Full Body, Lower Back, Hamstrings', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Sumo Deadlift', category: 'Quads, Glutes, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Front Squat', category: 'Quads, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Paused Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Weighted Pull-Up', category: 'Upper Back, Biceps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
    { name: 'Weighted Dips', category: 'Triceps, Chest', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
    { name: 'Pendlay Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Incline Barbell Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: "Farmer's Walk", category: 'Full Body, Traps, Forearms', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
    { name: 'Trap Bar Deadlift', category: 'Full Body, Quads', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Pistol Squat', category: 'Quads, Glutes, Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
    { name: 'Nordic Curl', category: 'Hamstrings', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
    { name: 'Good Morning', category: 'Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Dragon Flag', category: 'Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
    { name: 'Hanging Leg Raise', category: 'Core', icon_name: 'sports-gymnastics', level: 'Advanced', equipment: 'Bodyweight' },
    { name: 'Zercher Squat', category: 'Quads, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Rack Pull', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Single Leg Deadlift', category: 'Hamstrings, Glutes, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Landmine Press', category: 'Chest, Shoulders', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Landmine Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Overhead Carry', category: 'Full Body, Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
    { name: 'Cable Crunch', category: 'Core', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Cable' },
    { name: 'GHD Sit-Up', category: 'Core, Hip Flexors', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
    { name: 'Reverse Hyper', category: 'Glutes, Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Other' },
    { name: 'Spider Curl', category: 'Biceps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Dumbbell' },
    { name: 'Jefferson Curl', category: 'Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Hatfield Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Seal Row', category: 'Upper Back', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Lat Pull-Over', category: 'Upper Back, Chest', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Cable' },
    { name: 'Meadows Row', category: 'Upper Back, Traps', icon_name: 'fitness-center', level: 'Advanced', equipment: 'Barbell' },
    { name: 'Clean & Jerk', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
    { name: 'Snatch', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
    { name: 'Power Clean', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
    { name: 'Power Snatch', category: 'Full Body', icon_name: 'emoji-events', level: 'Expert', equipment: 'Olympic' },
    { name: 'Handstand Push-Up', category: 'Shoulders, Triceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'One-Arm Push-Up', category: 'Chest, Triceps, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'One-Arm Pull-Up', category: 'Upper Back, Biceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Planche Push-Up', category: 'Chest, Shoulders, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Front Lever', category: 'Upper Back, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Back Lever', category: 'Upper Back, Core', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Human Flag', category: 'Core, Shoulders', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Ring Muscle-Up', category: 'Upper Back, Chest, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    { name: 'Bar Muscle-Up', category: 'Upper Back, Chest, Triceps', icon_name: 'sports-gymnastics', level: 'Expert', equipment: 'Bodyweight' },
    { name: 'Atlas Stone Lift', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    { name: 'Tire Flip', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    { name: 'Yoke Walk', category: 'Full Body, Core', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    { name: 'Log Press', category: 'Shoulders, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
    { name: 'Safety Bar Squat', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Deficit Deadlift', category: 'Full Body, Hamstrings', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Tempo Squat (5-0-5)', category: 'Quads, Glutes', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Paused Deadlift', category: 'Full Body, Lower Back', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Competition Bench Press', category: 'Chest, Triceps', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Banded Deadlift', category: 'Full Body', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Sumo High Pull', category: 'Full Body, Shoulders', icon_name: 'fitness-center', level: 'Expert', equipment: 'Barbell' },
    { name: 'Weighted GHD Extension', category: 'Glutes, Hamstrings, Lower Back', icon_name: 'fitness-center', level: 'Expert', equipment: 'Other' },
];

export const TEMPLATE_SEEDS: TemplateSeed[] = [
    {
      name: 'Push Day',
      description: 'Chest, Shoulders & Triceps focus',
      category: 'Push',
      exercises: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Barbell Military Press', 'Tricep Pushdown'],
    },
    {
      name: 'Pull Day',
      description: 'Back & Biceps focus',
      category: 'Pull',
      exercises: ['Pull-Up', 'Barbell Row', 'Seated Cable Row', 'Dumbbell Bicep Curl'],
    },
    {
      name: 'Legs',
      description: 'Quads, Hamstrings & Calves focus',
      category: 'Legs',
      exercises: ['Barbell Back Squat', 'Romanian Deadlift', 'Leg Press', 'Seated Calf Raise'],
    },
    {
      name: 'Upper / Lower',
      description: 'Alternating upper and lower body tracks',
      category: 'Split',
      exercises: ['Barbell Bench Press', 'Barbell Row', 'Barbell Back Squat', 'Dumbbell Shoulder Press'],
    },
];
