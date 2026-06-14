import { getDatabase } from '../database/database';

export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type IntensityLevel = 'Light' | 'Moderate' | 'High' | 'Extreme';

export interface BuilderConfig {
  bodyPart: string;
  muscleFocus: string[]; // specific muscles, e.g. ['Upper Back', 'Lats']
  experience: ExperienceLevel;
  intensity: IntensityLevel;
  equipment: string[];
  durationMinutes: number; // 15, 30, 45, 60, 75, 90
}

export interface GeneratedExercise {
  exerciseId: number;
  name: string;
  iconName: string;
  primaryMuscle: string;
  equipment: string;
  sets: number;
  reps: string;
  restSeconds: number;
}

export interface GeneratedWorkout {
  name: string;
  description: string;
  estimatedDuration: number;
  exercises: GeneratedExercise[];
}

export const BODY_PARTS = [
  { name: 'Chest', muscles: ['Chest'] },
  { name: 'Back', muscles: ['Upper Back', 'Lower Back', 'Lats', 'Traps'] },
  { name: 'Shoulders', muscles: ['Shoulders', 'Rear Delts'] },
  { name: 'Legs', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] },
  { name: 'Arms', muscles: ['Biceps', 'Triceps', 'Forearms'] },
  { name: 'Core', muscles: ['Core', 'Obliques'] },
  { name: 'Full Body', muscles: ['Full Body'] },
];

export const EQUIPMENT_OPTIONS = [
  'Full Gym', 'Bodyweight', 'Dumbbell', 'Barbell', 'Machine', 'Cable', 'Bands', 'Kettlebell', 'Olympic'
];

export class WorkoutBuilderEngine {
  private static getDurationExerciseCount(minutes: number): number {
    switch(minutes) {
      case 15: return 3;
      case 30: return 4;
      case 45: return 5;
      case 60: return 6;
      case 75: return 7;
      case 90: return 8;
      default: return 5;
    }
  }

  private static getVolumeParams(experience: ExperienceLevel, intensity: IntensityLevel) {
    let sets = 3;
    let reps = '10-15';
    let rest = 60;

    switch(experience) {
      case 'Beginner': sets = 3; reps = '10-15'; break;
      case 'Intermediate': sets = 4; reps = '8-12'; break;
      case 'Advanced': sets = 4; reps = '6-12'; break;
      case 'Expert': sets = 5; reps = '5-10'; break;
    }

    if (intensity === 'Light') { sets = Math.max(2, sets - 1); rest = 60; }
    else if (intensity === 'High') { sets += 1; rest = 90; }
    else if (intensity === 'Extreme') { sets += 1; rest = 120; }

    return { sets, reps, rest };
  }

  public static generate(config: BuilderConfig): GeneratedWorkout {
    const db = getDatabase();
    
    // 1. Fetch all exercises
    const allExercises = db.getAllSync<any>(`
      SELECT id, name, category, icon_name, level, equipment, primary_muscle, secondary_muscle, compound_isolation 
      FROM Exercise 
      WHERE is_custom = 0;
    `);

    // 2. Filter by Equipment
    let filtered = allExercises;
    if (!config.equipment.includes('Full Gym')) {
      filtered = filtered.filter(ex => 
        config.equipment.includes(ex.equipment) || ex.equipment === 'Bodyweight' || ex.equipment === 'Other'
      );
    }

    // 3. Filter by Muscle Focus
    // If Full Body is selected, we include all. Otherwise match muscle focus.
    if (config.bodyPart !== 'Full Body' && config.muscleFocus.length > 0) {
      filtered = filtered.filter(ex => {
        return config.muscleFocus.some(focus => 
          ex.primary_muscle.includes(focus) || ex.secondary_muscle.includes(focus) || ex.category.includes(focus)
        );
      });
    }

    // 4. Group by Compound / Isolation
    const compounds = filtered.filter(ex => ex.compound_isolation === 'Compound');
    const isolations = filtered.filter(ex => ex.compound_isolation === 'Isolation');

    // 5. Build workout prioritizing compounds
    const targetCount = this.getDurationExerciseCount(config.durationMinutes);
    const selectedExercises: any[] = [];
    const usedMovementPatterns = new Set<string>();

    const addExercise = (ex: any) => {
      // Basic movement pattern heuristic (first word of exercise usually indicates base movement)
      const pattern = ex.name.split(' ')[0].toLowerCase();
      if (!usedMovementPatterns.has(pattern)) {
        selectedExercises.push(ex);
        usedMovementPatterns.add(pattern);
        return true;
      }
      return false;
    };

    // Shuffle helper
    const shuffle = (array: any[]) => array.sort(() => Math.random() - 0.5);

    // Pick Compounds (up to 60% of workout)
    const compoundTarget = Math.ceil(targetCount * 0.6);
    const shuffledCompounds = shuffle([...compounds]);
    for (const ex of shuffledCompounds) {
      if (selectedExercises.length >= compoundTarget) break;
      addExercise(ex);
    }

    // Fill the rest with Isolations
    const shuffledIsolations = shuffle([...isolations]);
    for (const ex of shuffledIsolations) {
      if (selectedExercises.length >= targetCount) break;
      addExercise(ex);
    }

    // If still missing (due to pattern filtering), just add anything
    if (selectedExercises.length < targetCount) {
      for (const ex of shuffle([...filtered])) {
        if (selectedExercises.length >= targetCount) break;
        if (!selectedExercises.find(s => s.id === ex.id)) {
          selectedExercises.push(ex);
        }
      }
    }

    // Map to Output
    const vol = this.getVolumeParams(config.experience, config.intensity);
    
    const outputExercises: GeneratedExercise[] = selectedExercises.map(ex => ({
      exerciseId: ex.id,
      name: ex.name,
      iconName: ex.icon_name,
      primaryMuscle: ex.primary_muscle || ex.category,
      equipment: ex.equipment,
      sets: vol.sets,
      reps: vol.reps,
      restSeconds: vol.rest
    }));

    return {
      name: `${config.experience} ${config.bodyPart} Workout`,
      description: `Smart generated workout focusing on ${config.muscleFocus.join(', ')}`,
      estimatedDuration: config.durationMinutes,
      exercises: outputExercises
    };
  }
}
