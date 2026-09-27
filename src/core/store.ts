import { create } from 'zustand';
import { getDatabase, initDatabase } from '../database/database';
import { toDatabaseWeight, toDisplayWeight } from '../utils/unitConversion';
import { toLocalDateStr, todayLocalStr, parseLocalDateStr, addDaysToDateStr } from '../utils/dateUtils';
import { buildCalendarGrid, gridBounds } from './calendarLogic';
import { isNewPersonalRecord } from './personalRecord';
import { buildWeekStrip, computeStreak, streakMessage, weekProgress } from './streak';
import type { WeekDay } from './streak';

import StepTracker from '../../modules/fitconnect-step-tracker';

/** A year bounds the streak query regardless of how much history exists. */
const STREAK_LOOKBACK_DAYS = 365;

export interface UserProfile {
  id: number;
  username: string;
  avatarUri: string | null;
  weightUnit: string;
  biometricEnabled: boolean;
  pinCode: string | null;
  scheduledWorkoutDays: number[];
  restTimerSeconds: number;
}

export interface UserStats {
  age: number;
  weight: number;
  height: number;
  experience: string;
  loggedAt: string;
}

export interface ExerciseSetState {
  id?: number;
  setIndex: number;
  weight: number;
  reps: number;
  isCompleted: boolean;
  isWarmup: boolean;
  isFailure: boolean;
}

export interface WorkoutExerciseState {
  id?: number;
  exerciseId: number;
  name: string;
  category: string;
  iconName: string;
  level?: string;
  equipment?: string;
  sets: ExerciseSetState[];
}

export interface ActiveSessionState {
  name: string;
  templateId: number | null;
  exercises: WorkoutExerciseState[];
  startTime: number; // timestamp
}

export interface CompletedSessionMetrics {
  sessionId: number;
  name: string;
  durationSeconds: number;
  totalVolume: number;
  newPrCount: number;
  newPrList: { exerciseName: string; weight: number; reps: number; isNew: boolean }[];
  intensityRating: number;
}

interface FitConnectStore {
  user: UserProfile | null;
  activeSession: ActiveSessionState | null;
  elapsedSeconds: number;
  timerIntervalId: any;
  recentCompletedMetrics: CompletedSessionMetrics | null;
  latestStats: UserStats | null;
  needsStatsUpdate: boolean;
  /** Rest duration applied between sets, mirrored from the user's profile. */
  restTimerSeconds: number;
  
  // Actions
  bootstrap: () => void;
  registerUser: (username: string, avatarUri: string | null) => UserProfile;
  saveUserStats: (age: number, weight: number, height: number, experience: string) => void;
  logoutUser: () => void;
  updateUserSettings: (weightUnit: string, biometricEnabled: boolean) => void;
  updateUserSchedule: (days: number[]) => void;
  updateRestTimer: (seconds: number) => void;
  
  // Workout Actions
  startWorkout: (name: string, templateId?: number | null) => void;
  startGeneratedWorkout: (workout: any) => void;
  addExerciseToSession: (exerciseId: number) => void;
  removeExerciseFromSession: (index: number) => void;
  addSetToExercise: (exerciseIndex: number) => void;
  removeSetFromExercise: (exerciseIndex: number, setIndex: number) => void;
  updateSet: (exerciseIndex: number, setIndex: number, fields: Partial<ExerciseSetState>) => void;
  cancelWorkout: () => void;
  finishWorkout: (intensityRating: number, notes: string) => void;
  saveGeneratedTemplate: (workout: any, name: string) => void;
  saveSessionAsTemplate: (sessionId: number, name: string) => void;
  
  // Heatmap & History
  /**
   * `scheduledDays` is passed in rather than read from the store so that the result
   * is a pure function of its arguments. Callers memoise this, and with React
   * Compiler enabled a dependency that is only read *inside* the action is invisible
   * to the compiler and gets cached away -- which left the calendar showing stale
   * rest/missed days after the schedule was edited in Settings.
   */
  getAdvancedCalendarData: (startStr: string, endStr: string, scheduledDays?: number[]) => any;
  getStreakData: (scheduledDays?: number[]) => {
    current: number;
    longest: number;
    week: WeekDay[];
    done: number;
    target: number;
    missedThisWeek: number;
    message: string;
  } | null;
  getHistory: () => any[];
  getWorkoutDetails: (sessionId: number) => any;
  getExercises: () => any[];
  addCustomExercise: (name: string, category: string) => void;
  getPersonalRecords: () => any[];
  getLastPerformance: (exerciseId: number) => { weight: number; reps: number[] } | null;

  // Step Tracking
  getDailyStepMetrics: () => any;
  enableStepTracking: () => Promise<boolean>;
  getStepStreak: () => number;
  getTodayStepBuckets: () => number[];
  getStepAchievements: () => { id: string; title: string; threshold: number; unlockedAt: string | null }[];
  getWeeklyStepProgress: () => { date: string; steps: number; goalMet: boolean }[];
}



/**
 * The user's daily step goal. Extracted so the streak and weekly-progress selectors
 * do not each call getDailyStepMetrics() -- which runs two further queries -- purely
 * to read this one value. Footsteps polls those selectors every 15s while visible.
 */
const readDailyStepGoal = (userId: number): number => {
  try {
    const stats = getDatabase().getFirstSync<any>(
      'SELECT daily_step_goal FROM UserStats WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1;',
      [userId]
    );
    return stats?.daily_step_goal || 10000;
  } catch {
    return 10000;
  }
};

/**
 * Drives `elapsedSeconds` from the absolute start timestamp rather than a counter,
 * so the reading stays correct across background throttling and app restarts.
 */
const startElapsedTimer = (
  set: (fn: (state: FitConnectStore) => Partial<FitConnectStore>) => void,
  previousIntervalId: any
) => {
  if (previousIntervalId) clearInterval(previousIntervalId);
  return setInterval(() => {
    set(state => {
      if (!state.activeSession) return state;
      return { elapsedSeconds: Math.floor((Date.now() - state.activeSession.startTime) / 1000) };
    });
  }, 1000);
};

/**
 * Writes the in-progress session to SQLite.
 *
 * The active session used to live only in the Zustand store, so if Android
 * reclaimed the app while the user was mid-workout (routine during a long gym
 * session) every logged set was lost with no way to recover. Persisting on each
 * mutation keeps the local-first guarantee the rest of the app makes.
 */
const persistActiveSession = (userId: number, session: ActiveSessionState) => {
  try {
    getDatabase().runSync(
      `INSERT INTO ActiveSession (id, user_id, name, template_id, start_time, exercises, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         user_id = excluded.user_id,
         name = excluded.name,
         template_id = excluded.template_id,
         start_time = excluded.start_time,
         exercises = excluded.exercises,
         updated_at = CURRENT_TIMESTAMP;`,
      [userId, session.name, session.templateId, session.startTime, JSON.stringify(session.exercises)]
    );
  } catch {
    // Never let a persistence failure break the live workout.
  }
};

const clearPersistedActiveSession = () => {
  try {
    getDatabase().runSync('DELETE FROM ActiveSession;');
  } catch {}
};

/**
 * Starting weight for a freshly added exercise, in the user's display unit.
 *
 * Previously hardcoded to 135 -- an lbs-centric barbell default that, with the app's
 * default unit of kgs, pre-filled every set with 135 kg (~298 lb) and inflated the
 * logged volume of anyone who did not overwrite it. Now seeded from the last time
 * the user actually performed the exercise, falling back to 0.
 */
const seedWeightFor = (
  exerciseId: number,
  weightUnit: string,
  lookup: (id: number) => { weight: number; reps: number[] } | null
): { weight: number; reps: number } => {
  const last = lookup(exerciseId);
  if (!last) return { weight: 0, reps: 10 };
  return {
    weight: toDisplayWeight(last.weight, weightUnit),
    reps: last.reps[0] || 10,
  };
};

export const useStore = create<FitConnectStore>((set, get) => ({
  user: null,
  activeSession: null,
  elapsedSeconds: 0,
  timerIntervalId: null,
  recentCompletedMetrics: null,
  latestStats: null,
  needsStatsUpdate: false,
  restTimerSeconds: 60,

  bootstrap: () => {
    initDatabase();
    
    // Resume native step tracking, but only if ACTIVITY_RECOGNITION is already
    // granted. Starting the health foreground service without it throws on
    // Android 14+, and the sensor delivers nothing on Android 10+ regardless.
    // The permission prompt itself is raised in context from the Footsteps screen.
    try {
      if (StepTracker.hasPermission()) {
        StepTracker.startTracking();
      }
    } catch {
      console.log('Native step tracker not available in this environment.');
    }

    const db = getDatabase();
    
    // Check if user exists. Ordered by id so the ORIGINAL profile is always the
    // one adopted: without it SQLite may return any row, and picking a stray
    // second profile would present the user with an empty history.
    const users = db.getAllSync<any>('SELECT * FROM User ORDER BY id ASC LIMIT 1;');
    if (users.length > 0) {
      const u = users[0];
      set({
        user: {
          id: u.id,
          username: u.username,
          avatarUri: u.avatar_uri,
          weightUnit: u.weight_unit,
          biometricEnabled: u.biometric_enabled === 1,
          pinCode: u.pin_code,
          scheduledWorkoutDays: u.scheduled_workout_days ? u.scheduled_workout_days.split(',').map(Number) : [1, 3, 5],
          restTimerSeconds: u.rest_timer_seconds || 60,
        },
        restTimerSeconds: u.rest_timer_seconds || 60,
      });

      // Restore an interrupted workout, if the app was killed mid-session.
      try {
        const saved = db.getFirstSync<any>('SELECT * FROM ActiveSession WHERE id = 1;');
        if (saved && saved.user_id === u.id) {
          const exercises = JSON.parse(saved.exercises) as WorkoutExerciseState[];
          const restored: ActiveSessionState = {
            name: saved.name,
            templateId: saved.template_id,
            exercises,
            startTime: saved.start_time,
          };
          // Elapsed time is derived from the original start timestamp, so the timer
          // reflects real wall-clock duration rather than restarting from zero.
          set({
            activeSession: restored,
            elapsedSeconds: Math.max(0, Math.floor((Date.now() - saved.start_time) / 1000)),
            timerIntervalId: startElapsedTimer(set, get().timerIntervalId),
          });
        }
      } catch {
        // Corrupt or unreadable snapshot: drop it rather than blocking startup.
        clearPersistedActiveSession();
      }

      // Fetch stats
      const stats = db.getAllSync<any>('SELECT * FROM UserStats WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1;', [u.id]);
      if (stats.length > 0) {
        const s = stats[0];
        const latestStats = {
          age: s.age, weight: s.weight, height: s.height, experience: s.experience, loggedAt: s.logged_at
        };
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const needsStatsUpdate = new Date(s.logged_at) < thirtyDaysAgo;
        set({ latestStats, needsStatsUpdate });
      } else {
        set({ latestStats: null, needsStatsUpdate: true });
      }
    }
  },

  registerUser: (username: string, avatarUri: string | null) => {
    const db = getDatabase();

    // FitConnect is a single-profile app: every query keys off one User row, and
    // bootstrap() adopts the lowest id. Inserting unconditionally therefore
    // created a SECOND profile whenever this screen was reached with one already
    // present -- after which the user's sessions, records and settings all still
    // belonged to the first row and the app looked wiped. Registering is now
    // idempotent: an existing profile is renamed and adopted, never duplicated.
    const existing = db.getFirstSync<any>('SELECT * FROM User ORDER BY id ASC LIMIT 1;');

    if (existing) {
      db.runSync('UPDATE User SET username = ?, avatar_uri = ? WHERE id = ?;', [
        username || existing.username || 'User',
        avatarUri ?? existing.avatar_uri ?? '',
        existing.id,
      ]);

      const adopted: UserProfile = {
        id: existing.id,
        username: username || existing.username,
        avatarUri: avatarUri ?? existing.avatar_uri,
        weightUnit: existing.weight_unit || 'kgs',
        biometricEnabled: existing.biometric_enabled === 1,
        pinCode: existing.pin_code ?? null,
        scheduledWorkoutDays: existing.scheduled_workout_days
          ? existing.scheduled_workout_days.split(',').map(Number)
          : [1, 3, 5],
        restTimerSeconds: existing.rest_timer_seconds || 60,
      };

      // Carry the existing profile's stats across, so adopting does not present
      // the onboarding stats prompt to someone who already filled it in.
      const priorStats = db.getFirstSync<any>(
        'SELECT * FROM UserStats WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1;',
        [existing.id]
      );
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      set({
        user: adopted,
        restTimerSeconds: adopted.restTimerSeconds,
        latestStats: priorStats
          ? {
              age: priorStats.age,
              weight: priorStats.weight,
              height: priorStats.height,
              experience: priorStats.experience,
              loggedAt: priorStats.logged_at,
            }
          : null,
        needsStatsUpdate: priorStats ? new Date(priorStats.logged_at) < thirtyDaysAgo : true,
      });
      return adopted;
    }

    const result = db.runSync(
      'INSERT INTO User (username, avatar_uri, weight_unit, biometric_enabled) VALUES (?, ?, "kgs", 0);',
      [username || 'User', avatarUri || '']
    );

    const newUser: UserProfile = {
      id: result.lastInsertRowId,
      username,
      avatarUri,
      weightUnit: 'kgs',
      biometricEnabled: false,
      pinCode: null,
      scheduledWorkoutDays: [1, 3, 5],
      restTimerSeconds: 60,
    };

    set({ user: newUser, latestStats: null, needsStatsUpdate: true });
    return newUser;
  },

  saveUserStats: (age: number, weight: number, height: number, experience: string) => {
    const user = get().user;
    if (!user) return;
    const db = getDatabase();
    
    const loggedAt = new Date().toISOString();
    db.runSync(
      'INSERT INTO UserStats (user_id, age, weight, height, experience, logged_at) VALUES (?, ?, ?, ?, ?, ?);',
      [user.id, age, weight, height, experience, loggedAt]
    );

    set({ 
      latestStats: { age, weight, height, experience, loggedAt },
      needsStatsUpdate: false 
    });
  },

  logoutUser: () => {
    const db = getDatabase();
    try { db.runSync('DELETE FROM User;'); } catch {}
    try { db.runSync('DELETE FROM UserStats;'); } catch {}
    try { db.runSync('DELETE FROM WorkoutSession;'); } catch {}
    try { db.runSync('DELETE FROM PersonalRecord;'); } catch {}
    try { db.runSync('DELETE FROM ActiveSession;'); } catch {}

    // Stop the elapsed timer too, otherwise the interval outlives the profile.
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);

    set({
      user: null,
      activeSession: null,
      elapsedSeconds: 0,
      timerIntervalId: null,
      latestStats: null,
      needsStatsUpdate: false,
      recentCompletedMetrics: null,
    });
  },

  updateUserSettings: (weightUnit: string, biometricEnabled: boolean) => {
    const user = get().user;
    if (!user) return;
    
    const db = getDatabase();
    db.runSync(
      'UPDATE User SET weight_unit = ?, biometric_enabled = ? WHERE id = ?;',
      [weightUnit, biometricEnabled ? 1 : 0, user.id]
    );
    
    set({
      user: {
        ...user,
        weightUnit,
        biometricEnabled,
      }
    });
  },

  updateUserSchedule: (days: number[]) => {
    const user = get().user;
    if (!user) return;
    const db = getDatabase();
    db.runSync('UPDATE User SET scheduled_workout_days = ? WHERE id = ?;', [days.join(','), user.id]);
    set({ user: { ...user, scheduledWorkoutDays: days } });
  },

  updateRestTimer: (seconds: number) => {
    const user = get().user;
    if (!user) return;
    const db = getDatabase();
    db.runSync('UPDATE User SET rest_timer_seconds = ? WHERE id = ?;', [seconds, user.id]);
    set({ user: { ...user, restTimerSeconds: seconds }, restTimerSeconds: seconds });
  },

  startWorkout: (name: string, templateId: number | null = null) => {
    // Clear any existing timer
    const currentInterval = get().timerIntervalId;
    if (currentInterval) clearInterval(currentInterval);

    const db = getDatabase();
    let exercises: WorkoutExerciseState[] = [];
    
    if (templateId) {
      // Load exercises from template
      const tempExs = db.getAllSync<any>(`
        SELECT te.exercise_id, e.name, e.category, e.icon_name, e.level, e.equipment
        FROM TemplateExercise te
        JOIN Exercise e ON te.exercise_id = e.id
        WHERE te.template_id = ?
        ORDER BY te.order_index ASC;
      `, [templateId]);
      
      const weightUnit = get().user?.weightUnit || 'kgs';
      exercises = tempExs.map(te => {
        const seed = seedWeightFor(te.exercise_id, weightUnit, get().getLastPerformance);
        return {
          exerciseId: te.exercise_id,
          name: te.name,
          category: te.category,
          iconName: te.icon_name,
          level: te.level,
          equipment: te.equipment,
          sets: [
            { setIndex: 0, weight: seed.weight, reps: seed.reps, isCompleted: false, isWarmup: false, isFailure: false }
          ]
        };
      });
    }

    const intervalId = startElapsedTimer(set, currentInterval);

    const session: ActiveSessionState = {
      name,
      templateId,
      exercises,
      startTime: Date.now(),
    };

    set({ activeSession: session, elapsedSeconds: 0, timerIntervalId: intervalId });

    const user = get().user;
    if (user) persistActiveSession(user.id, session);
  },

  startGeneratedWorkout: (workout: any) => {
    const currentInterval = get().timerIntervalId;
    if (currentInterval) clearInterval(currentInterval);

    let exercises: WorkoutExerciseState[] = [];
    workout.exercises.forEach((ex: any) => {
      const sets: ExerciseSetState[] = [];
      for (let i = 0; i < ex.sets; i++) {
        sets.push({
          setIndex: i,
          weight: 0,
          reps: parseInt(ex.reps.split('-')[0]) || 10,
          isCompleted: false,
          isWarmup: false,
          isFailure: false
        });
      }
      exercises.push({
        exerciseId: ex.exerciseId,
        name: ex.name,
        category: ex.category || '',
        iconName: ex.iconName || 'fitness-center',
        level: ex.level || 'Intermediate',
        equipment: ex.equipment || 'Full Gym',
        sets
      });
    });

    const intervalId = startElapsedTimer(set, currentInterval);

    const session: ActiveSessionState = {
      name: workout.name,
      templateId: null, // It's not a template yet
      exercises,
      startTime: Date.now(),
    };

    set({ activeSession: session, elapsedSeconds: 0, timerIntervalId: intervalId });

    const user = get().user;
    if (user) persistActiveSession(user.id, session);
  },

  addExerciseToSession: (exerciseId: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const db = getDatabase();
    const ex = db.getFirstSync<any>('SELECT * FROM Exercise WHERE id = ?;', [exerciseId]);
    if (!ex) return;
    
    const seed = seedWeightFor(ex.id, get().user?.weightUnit || 'kgs', get().getLastPerformance);
    const newExercise: WorkoutExerciseState = {
      exerciseId: ex.id,
      name: ex.name,
      category: ex.category,
      iconName: ex.icon_name,
      level: ex.level,
      equipment: ex.equipment,
      sets: [
        { setIndex: 0, weight: seed.weight, reps: seed.reps, isCompleted: false, isWarmup: false, isFailure: false }
      ]
    };
    
    const updated = { ...active, exercises: [...active.exercises, newExercise] };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistActiveSession(user.id, updated);
  },

  removeExerciseFromSession: (index: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    newExs.splice(index, 1);
    
    const updated = { ...active, exercises: newExs };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistActiveSession(user.id, updated);
  },

  addSetToExercise: (exerciseIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    const targetEx = newExs[exerciseIndex];
    const prevSet = targetEx.sets[targetEx.sets.length - 1];
    
    const newSet: ExerciseSetState = {
      setIndex: targetEx.sets.length,
      weight: prevSet ? prevSet.weight : 0,
      reps: prevSet ? prevSet.reps : 10,
      isCompleted: false,
      isWarmup: false,
      isFailure: false,
    };
    
    targetEx.sets.push(newSet);
    const updated = { ...active, exercises: newExs };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistActiveSession(user.id, updated);
  },

  removeSetFromExercise: (exerciseIndex: number, setIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    const targetEx = newExs[exerciseIndex];
    
    targetEx.sets.splice(setIndex, 1);
    // Re-index sets
    targetEx.sets = targetEx.sets.map((s, i) => ({ ...s, setIndex: i }));
    
    const updated = { ...active, exercises: newExs };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistActiveSession(user.id, updated);
  },

  updateSet: (exerciseIndex: number, setIndex: number, fields: Partial<ExerciseSetState>) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    const targetSet = newExs[exerciseIndex].sets[setIndex];
    
    newExs[exerciseIndex].sets[setIndex] = {
      ...targetSet,
      ...fields
    };
    
    const updated = { ...active, exercises: newExs };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistActiveSession(user.id, updated);
  },

  cancelWorkout: () => {
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);
    clearPersistedActiveSession();
    set({ activeSession: null, elapsedSeconds: 0, timerIntervalId: null });
  },

  finishWorkout: (intensityRating: number, notes: string) => {
    const active = get().activeSession;
    const user = get().user;
    if (!active || !user) return;
    
    const db = getDatabase();
    const duration = get().elapsedSeconds;
    
    // Stop Timer
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);
    
    // Calculate total volume (in kg)
    let totalVolume = 0;
    active.exercises.forEach(ex => {
      ex.sets.forEach(set => {
        if (set.isCompleted) {
          const kgWeight = toDatabaseWeight(set.weight, user.weightUnit);
          totalVolume += kgWeight * set.reps;
        }
      });
    });
    
    // 1. Save WorkoutSession to SQLite
    const completedAt = new Date().toISOString();
    const sessionRes = db.runSync(
      `INSERT INTO WorkoutSession (user_id, template_id, name, duration_seconds, volume, intensity_rating, notes, completed_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [user.id, active.templateId, active.name, duration, totalVolume, intensityRating, notes, completedAt]
    );
    const sessionId = sessionRes.lastInsertRowId;
    
    // Update last_performed_at for template
    if (active.templateId) {
      db.runSync(
        'UPDATE WorkoutTemplate SET last_performed_at = ? WHERE id = ?;',
        [completedAt, active.templateId]
      );
    }
    
    // PR Check list (we will store the displayed weight for the summary, but save kg in DB)
    const prList: { exerciseName: string; weight: number; reps: number; isNew: boolean }[] = [];
    let prCount = 0;
    
    // 2. Save Exercises and Sets
    active.exercises.forEach((ex, exOrder) => {
      const weRes = db.runSync(
        'INSERT INTO WorkoutExercise (workout_session_id, exercise_id, order_index) VALUES (?, ?, ?);',
        [sessionId, ex.exerciseId, exOrder]
      );
      const weId = weRes.lastInsertRowId;
      
      let maxWeightInSessionKg = 0;
      let maxRepsForMaxWeight = 0;
      let maxWeightInSessionDisplay = 0;
      
      ex.sets.forEach(set => {
        const kgWeight = toDatabaseWeight(set.weight, user.weightUnit);
        db.runSync(
          `INSERT INTO ExerciseSet (workout_exercise_id, set_index, weight, reps, is_completed, is_warmup, is_failure)
           VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [weId, set.setIndex, kgWeight, set.reps, set.isCompleted ? 1 : 0, set.isWarmup ? 1 : 0, set.isFailure ? 1 : 0]
        );
        
        if (set.isCompleted && kgWeight > maxWeightInSessionKg) {
          maxWeightInSessionKg = kgWeight;
          maxWeightInSessionDisplay = typeof set.weight === 'string' ? parseFloat(set.weight) : set.weight;
          maxRepsForMaxWeight = set.reps;
        }
      });
      
      // 3. Detect PRs (using Kg values)
      if (maxWeightInSessionKg > 0) {
        const prevPr = db.getFirstSync<any>(
          'SELECT weight FROM PersonalRecord WHERE user_id = ? AND exercise_id = ? ORDER BY weight DESC LIMIT 1;',
          [user.id, ex.exerciseId]
        );
        
        // Compared at display precision, not raw float: see personalRecord.ts.
        const isNewPr = isNewPersonalRecord(maxWeightInSessionKg, prevPr?.weight ?? null, user.weightUnit);
        if (isNewPr) {
          db.runSync(
            'INSERT INTO PersonalRecord (user_id, exercise_id, weight, reps, achieved_at) VALUES (?, ?, ?, ?, ?);',
            [user.id, ex.exerciseId, maxWeightInSessionKg, maxRepsForMaxWeight, completedAt]
          );
          prCount++;
          prList.push({ exerciseName: ex.name, weight: maxWeightInSessionDisplay, reps: maxRepsForMaxWeight, isNew: true });
        } else {
          prList.push({ exerciseName: ex.name, weight: maxWeightInSessionDisplay, reps: maxRepsForMaxWeight, isNew: false });
        }
      }
    });
    
    clearPersistedActiveSession();

    // Set completed metrics (total volume here is in kg, completion.tsx will convert it for display)
    set({
      recentCompletedMetrics: {
        sessionId,
        name: active.name,
        durationSeconds: duration,
        totalVolume,
        newPrCount: prCount,
        newPrList: prList,
        intensityRating,
      },
      activeSession: null,
      elapsedSeconds: 0,
      timerIntervalId: null,
    });
  },

  /**
   * Streak figure and the current Mon-Sun strip.
   *
   * One query for the whole lookback window, reduced to a Set of local calendar
   * days, so the pure helpers in core/streak.ts can be called without touching
   * the database again. The window is a year, which bounds the work regardless
   * of how much history the user accumulates.
   */
  getStreakData: (scheduledDays?: number[]) => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return null;

    const days = scheduledDays ?? user.scheduledWorkoutDays ?? [1, 3, 5];
    const todayStr = todayLocalStr();
    const windowStart = addDaysToDateStr(todayStr, -(STREAK_LOOKBACK_DAYS - 1));

    // date(..., 'localtime') on both sides: the stored instant is UTC, and the
    // streak is a question about local calendar days.
    const rows = db.getAllSync<any>(
      `SELECT date(completed_at, 'localtime') AS d, MAX(intensity_rating) AS rating
         FROM WorkoutSession
        WHERE user_id = ?
          AND completed_at IS NOT NULL
          AND date(completed_at, 'localtime') BETWEEN ? AND ?
        GROUP BY d;`,
      [user.id, windowStart, todayStr]
    );

    const trained = new Set<string>(rows.map((r: any) => r.d));
    const ratings = new Map<string, number>(rows.map((r: any) => [r.d, r.rating ?? 0]));
    const hasSession = (d: string) => trained.has(d);

    const { current, longest } = computeStreak(todayStr, days, hasSession, STREAK_LOOKBACK_DAYS);
    const week = buildWeekStrip({
      todayStr,
      scheduledDays: days,
      hasSession,
      ratingFor: (d) => ratings.get(d) ?? 0,
    });

    const { done, target } = weekProgress(week, days);
    const missedThisWeek = week.filter((d) => d.status === 'missed').length;
    const todayStatus = week.find((d) => d.date === todayStr)?.status ?? 'rest';

    return {
      current,
      longest,
      week,
      done,
      target,
      missedThisWeek,
      message: streakMessage({ current, done, target, todayStatus, missedThisWeek }),
    };
  },

  getAdvancedCalendarData: (startStr: string, endStr: string, scheduledDays?: number[]) => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return null;

    // 1. Fetch workouts for the padded grid range.
    const { gridStart, gridEnd } = gridBounds(startStr, endStr);

    // Both the projection and the range filter convert completed_at (a UTC instant)
    // to the LOCAL calendar day. Comparing the raw ISO timestamp against a
    // 'YYYY-MM-DD 23:59:59' bound is not just a timezone hazard -- it is
    // lexicographically wrong, because the stored 'T' separator sorts above the
    // bound's space, so sessions on the final day of the range were silently
    // dropped (i.e. today's workout never appeared).
    const sessions = db.getAllSync<any>(`
      SELECT
        s.id,
        date(s.completed_at, 'localtime') as c_date,
        s.name,
        s.duration_seconds,
        s.intensity_rating,
        s.notes,
        GROUP_CONCAT(DISTINCT e.primary_muscle) as muscle_groups
      FROM WorkoutSession s
      LEFT JOIN WorkoutExercise we ON s.id = we.workout_session_id
      LEFT JOIN Exercise e ON we.exercise_id = e.id
      WHERE s.user_id = ?
        AND s.completed_at IS NOT NULL
        AND date(s.completed_at, 'localtime') BETWEEN ? AND ?
      GROUP BY s.id
      ORDER BY s.completed_at ASC;
    `, [user.id, gridStart, gridEnd]);

    // One entry per day; when a day has several sessions, keep the hardest.
    const sessionMap = new Map<string, any>();
    sessions.forEach(session => {
      const existing = sessionMap.get(session.c_date);
      if (!existing || session.intensity_rating > existing.intensity_rating) {
        sessionMap.set(session.c_date, session);
      }
    });

    const effectiveScheduledDays = scheduledDays ?? user.scheduledWorkoutDays ?? [1, 3, 5];
    const todayStr = todayLocalStr();

    const calendarGrid = buildCalendarGrid({
      startStr,
      endStr,
      todayStr,
      scheduledDays: effectiveScheduledDays,
      sessionsByDate: sessionMap,
    });

    // 2. Range metrics, over the visible (non-muted) days only.
    let rangeTotalRating = 0;
    let rangeRatedCount = 0;
    let rangeHighestRating = 0;
    let bestDayObj: any = null;

    calendarGrid.forEach(dayObj => {
      if (dayObj.isMuted || dayObj.rating <= 0) return;
      rangeTotalRating += dayObj.rating;
      rangeRatedCount++;
      if (dayObj.rating > rangeHighestRating) {
        rangeHighestRating = dayObj.rating;
        bestDayObj = dayObj;
      }
    });

    const avgRating = rangeRatedCount > 0 ? (rangeTotalRating / rangeRatedCount) : 0;

    // Previous Range Average for Improvement: the same number of days, immediately
    // before the current window.
    const startDate = parseLocalDateStr(startStr);
    const endDate = parseLocalDateStr(endStr);
    const rangeDays = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;

    const prevEndStr = addDaysToDateStr(startStr, -1);
    const prevStartStr = addDaysToDateStr(prevEndStr, -(rangeDays - 1));

    const prevSessions = db.getAllSync<any>(`
      SELECT intensity_rating FROM WorkoutSession
      WHERE user_id = ?
        AND completed_at IS NOT NULL
        AND date(completed_at, 'localtime') BETWEEN ? AND ?
        AND intensity_rating > 0
    `, [user.id, prevStartStr, prevEndStr]);

    let prevAvgRating = 0;
    if (prevSessions.length > 0) {
      prevAvgRating = prevSessions.reduce((sum, s) => sum + s.intensity_rating, 0) / prevSessions.length;
    }

    let improvement = 0;
    if (prevAvgRating > 0 && avgRating > 0) {
      improvement = ((avgRating - prevAvgRating) / prevAvgRating) * 100;
    } else if (prevAvgRating === 0 && avgRating > 0) {
      improvement = 100;
    }

    // "This Month" Stats
    const now = new Date();
    const firstDayStr = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
    const lastDayStr = toLocalDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0));

    const monthSessions = db.getAllSync<any>(`
      SELECT intensity_rating FROM WorkoutSession
      WHERE user_id = ?
        AND completed_at IS NOT NULL
        AND date(completed_at, 'localtime') BETWEEN ? AND ?
        AND intensity_rating > 0
    `, [user.id, firstDayStr, lastDayStr]);

    const thisMonthWorkouts = monthSessions.length;
    let thisMonthTotalRating = 0;
    let thisMonthHighestRating = 0;

    monthSessions.forEach(s => {
      thisMonthTotalRating += s.intensity_rating;
      if (s.intensity_rating > thisMonthHighestRating) {
        thisMonthHighestRating = s.intensity_rating;
      }
    });

    const thisMonthAvgRating = thisMonthWorkouts > 0 ? (thisMonthTotalRating / thisMonthWorkouts) : 0;

    return {
      calendarGrid,
      bestDay: bestDayObj,
      avgRating,
      improvement,
      rangeRatedCount,
      thisMonthWorkouts,
      thisMonthAvgRating,
      thisMonthHighestRating
    };
  },

  getHistory: () => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return [];
    
    return db.getAllSync<any>(`
      SELECT id, name, duration_seconds, volume, intensity_rating, completed_at
      FROM WorkoutSession
      WHERE user_id = ? AND completed_at IS NOT NULL
      ORDER BY completed_at DESC;
    `, [user.id]);
  },

  getWorkoutDetails: (sessionId: number) => {
    const db = getDatabase();
    
    const session = db.getFirstSync<any>(`
      SELECT id, name, duration_seconds, volume, intensity_rating, completed_at
      FROM WorkoutSession
      WHERE id = ?;
    `, [sessionId]);

    if (!session) return null;

    const exercises = db.getAllSync<any>(`
      SELECT we.id as workout_exercise_id, e.name, e.category, e.equipment, we.order_index
      FROM WorkoutExercise we
      JOIN Exercise e ON we.exercise_id = e.id
      WHERE we.workout_session_id = ?
      ORDER BY we.order_index ASC;
    `, [sessionId]);

    const detailedExercises = exercises.map(ex => {
      const sets = db.getAllSync<any>(`
        SELECT id, set_index, weight, reps, is_completed, is_warmup, is_failure
        FROM ExerciseSet
        WHERE workout_exercise_id = ?
        ORDER BY set_index ASC;
      `, [ex.workout_exercise_id]);

      return {
        ...ex,
        sets
      };
    });

    return {
      ...session,
      exercises: detailedExercises
    };
  },

  getExercises: () => {
    const db = getDatabase();
    return db.getAllSync<any>('SELECT * FROM Exercise ORDER BY category ASC, name ASC;');
  },

  addCustomExercise: (name: string, category: string) => {
    const db = getDatabase();
    db.runSync(
      "INSERT INTO Exercise (name, category, icon_name, is_custom) VALUES (?, ?, 'fitness-center', 1);",
      [name, category]
    );
  },

  getPersonalRecords: () => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return [];
    
    // One row per exercise: the user's CURRENT record.
    //
    // finishWorkout appends a new PersonalRecord row every time a record is beaten
    // and never supersedes the old ones, so this table is an append-only history. It
    // previously returned every historical row, which meant the result grew without
    // bound and listed the same exercise repeatedly. The history is still kept for
    // auditing; the selector now reports the standing record.
    return db.getAllSync<any>(`
      SELECT pr.id, e.name as exercise_name, pr.weight, pr.reps, pr.achieved_at
      FROM PersonalRecord pr
      JOIN Exercise e ON pr.exercise_id = e.id
      WHERE pr.user_id = ?
        AND pr.weight = (
          SELECT MAX(best.weight) FROM PersonalRecord best
          WHERE best.user_id = pr.user_id AND best.exercise_id = pr.exercise_id
        )
      GROUP BY pr.exercise_id
      ORDER BY pr.achieved_at DESC;
    `, [user.id]);
  },

  /**
   * The completed working sets for this exercise from the user's most recent
   * session that contained it. Weight is returned in kg (the storage unit);
   * callers convert for display. Returns null when there is no history yet --
   * the active-session screen previously showed a hardcoded
   * "Last: 140 lbs x 10, 10, 8" to every user regardless of their data.
   */
  getLastPerformance: (exerciseId: number) => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return null;

    try {
      const lastExercise = db.getFirstSync<any>(`
        SELECT we.id
        FROM WorkoutExercise we
        JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE we.exercise_id = ? AND s.user_id = ? AND s.completed_at IS NOT NULL
        ORDER BY s.completed_at DESC
        LIMIT 1;
      `, [exerciseId, user.id]);

      if (!lastExercise) return null;

      const sets = db.getAllSync<any>(`
        SELECT weight, reps FROM ExerciseSet
        WHERE workout_exercise_id = ? AND is_completed = 1 AND is_warmup = 0
        ORDER BY set_index ASC;
      `, [lastExercise.id]);

      if (sets.length === 0) return null;

      // Report the heaviest load carried in that session alongside each set's reps.
      const weight = sets.reduce((max, s) => (s.weight > max ? s.weight : max), 0);
      return { weight, reps: sets.map(s => s.reps) };
    } catch {
      return null;
    }
  },

  saveGeneratedTemplate: (workout: any, name: string) => {
    const db = getDatabase();
    const result = db.runSync(
      "INSERT INTO WorkoutTemplate (name, description, category) VALUES (?, ?, 'Smart Generated');",
      [name || workout.name, workout.description]
    );
    const templateId = result.lastInsertRowId;
    
    workout.exercises.forEach((ex: any, index: number) => {
      db.runSync(
        "INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (?, ?, ?);",
        [templateId, ex.exerciseId, index]
      );
    });
  },

  saveSessionAsTemplate: (sessionId: number, name: string) => {
    const db = getDatabase();
    const session = db.getFirstSync<any>('SELECT name FROM WorkoutSession WHERE id = ?;', [sessionId]);
    if (!session) return;

    const result = db.runSync(
      "INSERT INTO WorkoutTemplate (name, description, category) VALUES (?, ?, 'Saved from Session');",
      [name || session.name, 'A workout saved from your history.']
    );
    const templateId = result.lastInsertRowId;

    const exercises = db.getAllSync<any>('SELECT exercise_id, order_index FROM WorkoutExercise WHERE workout_session_id = ? ORDER BY order_index ASC;', [sessionId]);
    
    exercises.forEach((ex: any) => {
      db.runSync(
        "INSERT INTO TemplateExercise (template_id, exercise_id, order_index) VALUES (?, ?, ?);",
        [templateId, ex.exercise_id, ex.order_index]
      );
    });
  },

  getDailyStepMetrics: () => {
    const db = getDatabase();
    const user = get().user;
    const defaultMetrics = { steps: 0, distance: 0, calories: 0, active_minutes: 0, daily_step_goal: 10000 };
    
    if (!user) return defaultMetrics;

    // Fetch daily goal from UserStats
    let stepGoal = 10000;
    try {
      const stats = db.getFirstSync<any>('SELECT daily_step_goal FROM UserStats WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1;', [user.id]);
      if (stats && stats.daily_step_goal) {
        stepGoal = stats.daily_step_goal;
      }
    } catch {}

    // Fetch today's steps.
    // The native tracker keys DailySteps rows by date('now','localtime'), so the
    // lookup must use the local calendar day too. toISOString() gives the UTC day,
    // which returns the wrong row (or none) either side of local midnight.
    try {
      const today = todayLocalStr();
      const metrics = db.getFirstSync<any>('SELECT steps, distance, calories, active_minutes FROM DailySteps WHERE date = ?;', [today]);
      
      if (metrics) {
        return {
          ...metrics,
          daily_step_goal: stepGoal
        };
      }
    } catch {}

    return { ...defaultMetrics, daily_step_goal: stepGoal };
  },

  /**
   * Ensures ACTIVITY_RECOGNITION is granted and the background tracker is running.
   * Safe to call repeatedly; resolves to the resulting permission state.
   */
  enableStepTracking: async () => {
    try {
      const granted = StepTracker.hasPermission() || (await StepTracker.requestPermissionAsync());
      if (granted) {
        StepTracker.startTracking();
      }
      return granted;
    } catch {
      // Expo Go / web: the native module is unavailable.
      return false;
    }
  },

  /**
   * Consecutive days (ending today or yesterday) on which the step goal was met.
   * A streak is still "alive" if today is incomplete, so we allow it to end yesterday.
   */
  getStepStreak: () => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return 0;
    const goal = readDailyStepGoal(user.id);

    try {
      const rows = db.getAllSync<any>(
        'SELECT date, steps FROM DailySteps WHERE steps >= ? ORDER BY date DESC LIMIT 400;',
        [goal]
      );
      if (rows.length === 0) return 0;

      const metDays = new Set(rows.map(r => r.date));
      const today = todayLocalStr();

      // Anchor on today if it already qualifies, otherwise on yesterday.
      const cursor = new Date();
      if (!metDays.has(today)) {
        cursor.setDate(cursor.getDate() - 1);
        if (!metDays.has(toLocalDateStr(cursor))) return 0;
      }

      let streak = 0;
      while (metDays.has(toLocalDateStr(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
      return streak;
    } catch {
      return 0;
    }
  },

  /** Today's steps bucketed into twelve 2-hour slots, from the raw StepEvents log. */
  getTodayStepBuckets: () => {
    const db = getDatabase();
    const buckets = Array(12).fill(0);

    try {
      // StepEvents.timestamp defaults to CURRENT_TIMESTAMP (UTC), so convert to
      // local time before bucketing by hour.
      const rows = db.getAllSync<any>(`
        SELECT CAST(strftime('%H', timestamp, 'localtime') AS INTEGER) / 2 AS bucket, count(*) AS count
        FROM StepEvents
        WHERE date(timestamp, 'localtime') = date('now', 'localtime')
          AND activity_type != 'SHAKING'
        GROUP BY bucket;
      `);
      rows.forEach(r => {
        if (r.bucket >= 0 && r.bucket < 12) buckets[r.bucket] = r.count;
      });
    } catch {
      // Table may not exist on very old installs.
    }

    return buckets;
  },

  /** Milestone badges, unlocked by the first day that actually reached each threshold. */
  getStepAchievements: () => {
    const db = getDatabase();
    const milestones = [
      { id: 'first-5k', title: 'First 5K', threshold: 5000 },
      { id: '10k-champ', title: '10K Champ', threshold: 10000 },
      { id: 'half-marathon', title: 'Half Marathon', threshold: 25000 },
    ];

    return milestones.map(m => {
      let unlockedAt: string | null = null;
      try {
        const row = db.getFirstSync<any>(
          'SELECT date FROM DailySteps WHERE steps >= ? ORDER BY date ASC LIMIT 1;',
          [m.threshold]
        );
        unlockedAt = row ? row.date : null;
      } catch {}
      return { ...m, unlockedAt };
    });
  },

  /** Step totals for the current Monday-to-Sunday week. */
  getWeeklyStepProgress: () => {
    const db = getDatabase();
    const user = get().user;
    const goal = user ? readDailyStepGoal(user.id) : 10000;

    // Monday-anchored week, matching the M-T-W-T-F-S-S header on the screen.
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

    const days: { date: string; steps: number; goalMet: boolean }[] = [];
    let rowsByDate = new Map<string, number>();
    try {
      const start = toLocalDateStr(monday);
      const end = toLocalDateStr(new Date(monday.getTime() + 6 * 86400000));
      const rows = db.getAllSync<any>(
        'SELECT date, steps FROM DailySteps WHERE date BETWEEN ? AND ?;',
        [start, end]
      );
      rowsByDate = new Map(rows.map(r => [r.date, r.steps]));
    } catch {}

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      const key = toLocalDateStr(d);
      const steps = rowsByDate.get(key) || 0;
      days.push({ date: key, steps, goalMet: steps >= goal });
    }
    return days;
  }
}));
