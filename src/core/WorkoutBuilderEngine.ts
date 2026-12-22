import { getDatabase } from '../database/database';
import { movementPatternOf } from './movementPattern';
import { isAtOrBelowLevel } from './experienceLevel';
import { matchesEquipment } from './equipmentFilter';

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

/**
 * The catalogue files lat work under "Upper Back", so choosing Lats alone used to
 * match nothing and return an empty workout. These are its vertical pulls and pull-overs.
 */
const LAT_EXERCISES = new Set([
  'Pull-Up', 'Chin-Up', 'Lat Pulldown', 'Weighted Pull-Up', 'One-Arm Pull-Up', 'Lat Pull-Over',
  'Single-Arm DB Row', 'Seated Cable Row', 'Bar Muscle-Up', 'Ring Muscle-Up',
]);

export { EQUIPMENT_OPTIONS } from './equipmentFilter';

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
    //
    // Bodyweight stays unconditional: it needs no kit, and keeping it in guarantees
    // the pool is never empty whatever the user selected. 'Other' used to be
    // unconditional too, which was wrong -- it covers Atlas Stones, Tire Flips, Yoke
    // Walks and Log Presses, so a bodyweight-only user was being handed strongman
    // implements they have no access to. It is now opt-in like any other category.
    let filtered = allExercises.filter(ex => matchesEquipment(ex.equipment, config.equipment));

    // 3. Filter by Muscle Focus
    // If Full Body is selected, we include all. Otherwise match muscle focus.
    if (config.bodyPart !== 'Full Body' && config.muscleFocus.length > 0) {
      filtered = filtered.filter(ex => {
        const primary = ex.primary_muscle || '';
        const secondary = ex.secondary_muscle || '';
        const category = ex.category || '';
        return config.muscleFocus.some(focus =>
          (focus === 'Lats' && LAT_EXERCISES.has(ex.name)) || primary.includes(focus) || secondary.includes(focus) || category.includes(focus)
        );
      });
    }

    // 4. Prefer exercises at or below the user's stated experience level.
    //
    // The catalog carries a `level` per exercise and the builder asks the user for
    // theirs, but selection previously ignored it entirely -- so a Beginner could be
    // handed Rack Pulls and Pendlay Rows, and the result was still labelled
    // "Beginner ... Workout". This is a preference rather than a hard filter: if
    // there are not enough movements at or below their level to fill the session,
    // harder ones are still used rather than returning a short workout.
    const targetCount = this.getDurationExerciseCount(config.durationMinutes);

    const withinLevel = filtered.filter(ex => isAtOrBelowLevel(ex.level, config.experience));
    const pool = withinLevel.length >= targetCount ? withinLevel : filtered;

    // 5. Group by Compound / Isolation
    const compounds = pool.filter(ex => ex.compound_isolation === 'Compound');
    const isolations = pool.filter(ex => ex.compound_isolation === 'Isolation');

    // 6. Build workout prioritizing compounds
    const selectedExercises: any[] = [];
    const usedMovementPatterns = new Set<string>();

    const addExercise = (ex: any) => {
      const pattern = movementPatternOf(ex.name);
      if (!usedMovementPatterns.has(pattern)) {
        selectedExercises.push(ex);
        usedMovementPatterns.add(pattern);
        return true;
      }
      return false;
    };

    // Fisher-Yates. `sort(() => Math.random() - 0.5)` is an inconsistent comparator:
    // it biases the result and is formally undefined behaviour.
    const shuffle = (array: any[]) => {
      for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
      }
      return array;
    };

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
      for (const ex of shuffle([...pool])) {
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
