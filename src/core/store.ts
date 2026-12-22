import { AppState } from 'react-native';
import { create } from 'zustand';
import { getDatabase, initDatabase } from '../database/database';
import { eraseEverything, readScheduleExceptions, startedOn } from '../data/profile';
import { DEFAULT_PREFERENCES, progressionSettings, readPreferences, writePreferences } from '../data/preferences';
import type { Preferences } from '../data/preferences';
import { recommendAll } from '../data/progression';
import { muscleSegments, compoundIsolationOf, primaryMuscleOf, secondaryMusclesOf } from '../database/catalog';
import { followedSuggestion } from './progression';
import type { Recommendation } from './progression';
import type { TrainingGoal, EquipmentAccess, PlanInput } from './programPlan';
import { activatePlan, activeProgram, movePlannedSession, reschedulePlan } from '../data/programs';
import { toDatabaseWeight, toDisplayWeight } from '../utils/unitConversion';
import { toLocalDateStr, todayLocalStr, parseLocalDateStr, addDaysToDateStr } from '../utils/dateUtils';
import { buildCalendarGrid, gridBounds } from './calendarLogic';
import { estimateOneRepMax, findSessionPr } from './oneRepMax';
import { createPersistScheduler } from './persistScheduler';
import {
  withExerciseMoved,
  withSetAdded,
  withSetRemoved,
  withSetRestored,
  withSetUpdated,
  withSupersetToggled,
  withWeightsConverted,
} from './sessionEdits';
import type { ExerciseSetState, WorkoutExerciseState } from './sessionEdits';
import { isWorkingSet, totalVolume } from './workingSet';
import { abandonOutcome, hasLoggedWork, lastActivityOf } from './staleSession';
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
  goal: TrainingGoal | null;
  equipment: EquipmentAccess | null;
}

export interface UserStats {
  age: number;
  weight: number;
  height: number;
  experience: string;
  loggedAt: string;
}

export type { ExerciseSetState, WorkoutExerciseState } from './sessionEdits';

export interface ActiveSessionState {
  name: string;
  templateId: number | null;
  exercises: WorkoutExerciseState[];
  startTime: number; // timestamp
  /** The planned session this workout fulfils, if it was started from the plan. */
  plannedId?: number | null;
  /** When the session was last edited, so an abandoned one can be closed. See core/staleSession.ts. */
  lastActivityAt?: number;
}

/** A session closed for inactivity, reported once on the Home screen. */
export interface AbandonedSessionNotice {
  name: string;
  outcome: 'save' | 'discard';
}

/**
 * The last time the user performed an exercise, set by set.
 *
 * Every working set is kept with its own weight so the live session can ghost
 * the real previous figure into each row, which is what turns logging from
 * typing into confirming.
 */
export interface LastPerformance {
  sets: { weight: number; reps: number }[];
  /** Heaviest working set of that session, in kilograms. */
  topWeight: number;
  /** ISO timestamp of the session the sets came from. */
  performedAt: string;
}

/** One session's best effort at an exercise, for the progress chart. */
export interface ExerciseProgressPoint {
  date: string;
  /** Heaviest working set, in kilograms. */
  topWeight: number;
  /** Best estimated one-rep max from that session, in kilograms. */
  e1rm: number;
  volume: number;
}

export interface CompletedSessionMetrics {
  sessionId: number;
  name: string;
  durationSeconds: number;
  totalVolume: number;
  newPrCount: number;
  newPrList: { exerciseName: string; weight: number; reps: number; isNew: boolean }[];
  intensityRating: number;
  workingSets: number;
  /** What the engine suggests for each exercise next time, now that this session counts. */
  next: { exerciseName: string; recommendation: Recommendation }[];
}

interface FitConnectStore {
  user: UserProfile | null;
  preferences: Preferences;
  activeSession: ActiveSessionState | null;
  elapsedSeconds: number;
  timerIntervalId: any;
  recentCompletedMetrics: CompletedSessionMetrics | null;
  latestStats: UserStats | null;
  needsStatsUpdate: boolean;
  /** Rest duration applied between sets, mirrored from the user's profile. */
  restTimerSeconds: number;
  abandonedSessionNotice: AbandonedSessionNotice | null;

  // Actions
  bootstrap: () => void;
  registerUser: (username: string, avatarUri: string | null) => UserProfile;
  saveUserStats: (age: number, weight: number, height: number, experience: string) => void;
  logoutUser: () => void;
  updateUserSettings: (weightUnit: string, biometricEnabled: boolean) => void;
  updateUserSchedule: (days: number[]) => void;
  updateRestTimer: (seconds: number) => void;
  updateProfile: (changes: { username?: string; avatarUri?: string | null; goal?: TrainingGoal; equipment?: EquipmentAccess }) => void;
  updatePreferences: (changes: Partial<Preferences>) => void;
  /** Records a new bodyweight, carrying the other stats forward. */
  logBodyweight: (weightKg: number) => void;
  updateStepGoal: (steps: number) => void;
  /** Builds and schedules a plan, and makes its days, goal and equipment the profile's own. */
  adoptPlan: (input: PlanInput, name?: string) => void;
  /** Changes the training days, moving the active plan's remaining sessions onto them. */
  changeTrainingDays: (days: number[]) => void;
  
  // Workout Actions
  startWorkout: (name: string, templateId?: number | null, plannedId?: number | null) => void;
  startGeneratedWorkout: (workout: any) => void;
  addExerciseToSession: (exerciseId: number) => void;
  removeExerciseFromSession: (index: number) => void;
  replaceExerciseInSession: (index: number, exerciseId: number) => void;
  moveExerciseInSession: (index: number, direction: -1 | 1) => void;
  toggleSuperset: (index: number) => void;
  addSetToExercise: (exerciseIndex: number) => void;
  removeSetFromExercise: (exerciseIndex: number, setIndex: number) => void;
  restoreSet: (exerciseIndex: number, setIndex: number, restored: ExerciseSetState) => void;
  updateSet: (exerciseIndex: number, setIndex: number, fields: Partial<ExerciseSetState>) => void;
  cancelWorkout: () => void;
  /** `endedAt` backdates the save, for a session closed after the fact. Defaults to now. */
  /** Returns false, leaving the workout open, when no set has been ticked off. */
  finishWorkout: (intensityRating: number, notes: string, endedAt?: number) => boolean;
  /** Ends the active session if it has sat untouched too long. See core/staleSession.ts. */
  closeAbandonedSession: () => void;
  dismissAbandonedSessionNotice: () => void;
  saveGeneratedTemplate: (workout: any, name: string) => void;
  saveSessionAsTemplate: (sessionId: number, name: string) => void;
  renameTemplate: (templateId: number, name: string) => void;
  deleteTemplate: (templateId: number) => void;
  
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
  /**
   * A token that changes whenever the database has changed.
   *
   * Screens compare it on focus to decide whether their cached figures are
   * still good. It is derived from SQLite's own counters rather than from a
   * flag each mutation has to remember to set, so there is no way for a new
   * write path to leave a screen showing stale data.
   */
  getDataToken: () => string;
  /** Totals for the Home cards, computed in SQL rather than by loading rows. */
  getHomeSummary: () => { totalSessions: number; weekVolumeKg: number; weekSeconds: number };
  getWorkoutDetails: (sessionId: number) => any;
  getExercises: () => any[];
  /** `category` is an ordered, comma-separated muscle list, primary mover first. Returns the new id. */
  addCustomExercise: (name: string, category: string, equipment?: string, level?: string) => number;
  getPersonalRecords: () => any[];
  getLastPerformance: (exerciseId: number) => LastPerformance | null;
  /** Session-by-session strength history for one exercise, oldest first. */
  getExerciseProgress: (exerciseId: number) => ExerciseProgressPoint[];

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
/** Tells the running step service about new body metrics or a new goal. */
const refreshStepTracker = () => {
  try {
    if (StepTracker.hasPermission()) StepTracker.startTracking();
    StepTracker.refreshWidget();
  } catch {
    // Not available on this device; the app's own numbers are already saved.
  }
};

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
    // A session left open on screen is closed here; one left in the background
    // is caught by the AppState listener below the moment the app returns.
    useStore.getState().closeAbandonedSession();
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
      `INSERT INTO ActiveSession (id, user_id, name, template_id, start_time, exercises, planned_id, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         user_id = excluded.user_id,
         name = excluded.name,
         template_id = excluded.template_id,
         start_time = excluded.start_time,
         exercises = excluded.exercises,
         planned_id = excluded.planned_id,
         updated_at = CURRENT_TIMESTAMP;`,
      [userId, session.name, session.templateId, session.startTime, JSON.stringify(session.exercises), session.plannedId ?? null]
    );
  } catch {
    // Never let a persistence failure break the live workout.
  }
};

/**
 * Write-behind for the active session.
 *
 * Persisting used to run on every keystroke: measured at 10-24ms per call with
 * six exercises loaded, which is most of a frame budget spent on the JS thread
 * for each character typed. Value edits are now coalesced; everything else
 * still writes at once.
 *
 * The flush guarantees live in core/persistScheduler.ts and are tested there.
 */
const sessionWriter = createPersistScheduler<{ userId: number; session: ActiveSessionState }>({
  write: ({ userId, session }) => persistActiveSession(userId, session),
  delayMs: 400,
  maxWaitMs: 1500,
});

/**
 * Writes the session now. Used for every change that is not a value edit, so
 * the structure of the workout is never behind what is on screen.
 */
const persistNow = (userId: number, session: ActiveSessionState) => {
  sessionWriter.schedule({ userId, session });
  sessionWriter.flush();
};

/** Defers the write, for digits arriving one at a time. */
const persistSoon = (userId: number, session: ActiveSessionState) => {
  sessionWriter.schedule({ userId, session });
};

// Registered once, at module scope, rather than from a screen: leaving the
// foreground is the last reliable moment before Android may reclaim the app,
// and a subscription a screen has to remember to set up is one a screen can
// forget. This is the guarantee that a deferred edit is never lost.
AppState.addEventListener('change', (next) => {
  if (next !== 'active') sessionWriter.flush();
  // Checked before the first frame back, so a session abandoned overnight is
  // never shown still running.
  else useStore.getState().closeAbandonedSession();
});

/**
 * When a persisted session was last written, from the row's `updated_at`.
 *
 * Every edit writes the row, so this is the session's last activity. SQLite's
 * CURRENT_TIMESTAMP is UTC in "YYYY-MM-DD HH:MM:SS" form, which Date.parse
 * reads as local time unless it is made explicit ISO first.
 */
const parseSqliteUtc = (value: unknown): number | undefined => {
  if (typeof value !== 'string') return undefined;
  const ms = Date.parse(value.replace(' ', 'T') + 'Z');
  return Number.isFinite(ms) ? ms : undefined;
};

const clearPersistedActiveSession = () => {
  try {
    getDatabase().runSync('DELETE FROM ActiveSession;');
  } catch {}
};

/**
 * The opening set rows for an exercise, in the user's display unit.
 *
 * The weight was once hardcoded to 135 -- an lbs-centric barbell default that,
 * with the app's default unit of kgs, pre-filled every set with 135 kg (~298 lb)
 * and inflated the logged volume of anyone who did not overwrite it.
 *
 * It now reproduces the user's last session of that exercise set for set, so
 * starting a workout presents the numbers they are trying to match rather than a
 * grid of zeroes. A template carrying a prescription from the Smart Builder
 * overrides the count and the rep target.
 */
const seedSetsFor = (
  exerciseId: number,
  lookup: (id: number) => LastPerformance | null,
  targetSets?: number | null
): ExerciseSetState[] => {
  const last = lookup(exerciseId);

  // How many rows to open with: the template's prescription if it carries one,
  // otherwise however many sets the user did last time, otherwise a single row.
  const count = targetSets && targetSets > 0 ? targetSets : (last?.sets.length || 1);

  // Rows open empty. The previous session's figures are shown as ghosted
  // placeholders in the set row instead, and are filled in for real when the
  // user ticks the set off. Pre-filling the values outright looks identical to
  // work already logged, which is the one distinction a live session most needs
  // to make; leaving them empty keeps "done" and "to do" visually separate while
  // still costing a single tap to confirm.
  return Array.from({ length: count }, (_, setIndex) => ({
    setIndex,
    weight: 0,
    reps: 0,
    isCompleted: false,
    isWarmup: false,
    isFailure: false,
  }));
};

/** One database row to one profile, so the two places that load a user cannot drift apart. */
const toProfile = (u: any): UserProfile => ({
  id: u.id,
  username: u.username,
  avatarUri: u.avatar_uri,
  weightUnit: u.weight_unit || 'kgs',
  biometricEnabled: u.biometric_enabled === 1,
  pinCode: u.pin_code ?? null,
  scheduledWorkoutDays: u.scheduled_workout_days ? u.scheduled_workout_days.split(',').map(Number) : [1, 3, 5],
  restTimerSeconds: u.rest_timer_seconds || 60,
  goal: u.goal ?? null,
  equipment: u.equipment ?? null,
});

export const useStore = create<FitConnectStore>((set, get) => ({
  user: null,
  preferences: DEFAULT_PREFERENCES,
  activeSession: null,
  elapsedSeconds: 0,
  timerIntervalId: null,
  recentCompletedMetrics: null,
  latestStats: null,
  needsStatsUpdate: false,
  restTimerSeconds: 60,
  abandonedSessionNotice: null,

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
      // No step sensor or permission here; the Steps screen explains and asks.
    }

    const db = getDatabase();
    set({ preferences: readPreferences() });
    
    // Check if user exists. Ordered by id so the ORIGINAL profile is always the
    // one adopted: without it SQLite may return any row, and picking a stray
    // second profile would present the user with an empty history.
    const users = db.getAllSync<any>('SELECT * FROM User ORDER BY id ASC LIMIT 1;');
    if (users.length > 0) {
      const u = users[0];
      set({
        user: toProfile(u),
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
            plannedId: saved.planned_id,
            lastActivityAt: parseSqliteUtc(saved.updated_at),
          };
          // Elapsed time is derived from the original start timestamp, so the timer
          // reflects real wall-clock duration rather than restarting from zero.
          set({
            activeSession: restored,
            elapsedSeconds: Math.max(0, Math.floor((Date.now() - saved.start_time) / 1000)),
            timerIntervalId: startElapsedTimer(set, get().timerIntervalId),
          });
          // A session left open overnight is closed now, before any screen shows it.
          get().closeAbandonedSession();
        }
      } catch {
        // Corrupt or unreadable snapshot: drop it rather than blocking startup.
        sessionWriter.cancel();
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

      const adopted = toProfile({
        ...existing,
        username: username || existing.username,
        avatar_uri: avatarUri ?? existing.avatar_uri,
      });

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
      'INSERT INTO User (username, avatar_uri, weight_unit, biometric_enabled) VALUES (?, ?, \'kgs\', 0);',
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
      goal: null,
      equipment: null,
    };

    set({ user: newUser, latestStats: null, needsStatsUpdate: true });
    return newUser;
  },

  saveUserStats: (age: number, weight: number, height: number, experience: string) => {
    const user = get().user;
    if (!user) return;
    const db = getDatabase();
    
    const loggedAt = new Date().toISOString();
    // The step goal lives on the newest stats row, so a new row has to carry it over.
    db.runSync(
      'INSERT INTO UserStats (user_id, age, weight, height, experience, logged_at, daily_step_goal) VALUES (?, ?, ?, ?, ?, ?, ?);',
      [user.id, age, weight, height, experience, loggedAt, readDailyStepGoal(user.id)]
    );

    set({ 
      latestStats: { age, weight, height, experience, loggedAt },
      needsStatsUpdate: false 
    });
    refreshStepTracker();
  },

  logoutUser: () => {
    sessionWriter.cancel();
    try {
      StepTracker.stopTracking();
    } catch {
      // Nothing was running.
    }
    eraseEverything();
    refreshStepTracker();

    // Stop the elapsed timer too, otherwise the interval outlives the profile.
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);

    set({
      user: null,
      preferences: DEFAULT_PREFERENCES,
      restTimerSeconds: 60,
      abandonedSessionNotice: null,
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

    // The live workout holds weights as typed, in the old unit. Left alone, 60 kg
    // would be saved as 60 lb.
    const active = get().activeSession;
    if (active && weightUnit !== user.weightUnit) {
      const updated = {
        ...active,
        exercises: withWeightsConverted(active.exercises, (w) =>
          toDisplayWeight(toDatabaseWeight(w, user.weightUnit), weightUnit)
        ),
      };
      set({ activeSession: updated });
      persistNow(user.id, updated);
    }
    // Load steps are stored in the user's unit, so a custom step cannot follow a change of unit.
    if (weightUnit !== user.weightUnit) get().updatePreferences({ upperStep: null, lowerStep: null });
  },

  updateProfile: (changes) => {
    const user = get().user;
    if (!user) return;
    const next = { ...user, ...changes, username: changes.username?.trim() || user.username };
    getDatabase().runSync('UPDATE User SET username = ?, avatar_uri = ?, goal = ?, equipment = ? WHERE id = ?;', [
      next.username, next.avatarUri, next.goal, next.equipment, user.id,
    ]);
    set({ user: next });
  },

  updatePreferences: (changes) => {
    writePreferences(changes);
    set({ preferences: { ...get().preferences, ...changes } });
  },

  logBodyweight: (weightKg) => {
    const last = get().latestStats;
    if (!last || !(weightKg > 0)) return;
    get().saveUserStats(last.age, weightKg, last.height, last.experience);
  },

  updateStepGoal: (steps) => {
    const user = get().user;
    if (!user || !(steps > 0)) return;
    getDatabase().runSync(
      `UPDATE UserStats SET daily_step_goal = ?
        WHERE id = (SELECT id FROM UserStats WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1);`,
      [Math.round(steps), user.id]
    );
    refreshStepTracker();
  },

  adoptPlan: (input, name) => {
    const user = get().user;
    if (!user) return;
    activatePlan(user.id, input, name);
    get().updateUserSchedule(input.weekdays);
    get().updateProfile({ goal: input.goal, equipment: input.equipment });
  },

  changeTrainingDays: (days) => {
    const user = get().user;
    if (!user) return;
    const program = activeProgram(user.id);
    if (program) reschedulePlan(program, days);
    get().updateUserSchedule(days);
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

  startWorkout: (name: string, templateId: number | null = null, plannedId: number | null = null) => {
    // Clear any existing timer
    const currentInterval = get().timerIntervalId;
    if (currentInterval) clearInterval(currentInterval);

    const db = getDatabase();
    let exercises: WorkoutExerciseState[] = [];
    
    if (templateId) {
      // Load exercises from template
      const tempExs = db.getAllSync<any>(`
        SELECT te.exercise_id, te.target_sets, te.target_reps, te.rest_seconds,
               e.name, e.category, e.icon_name, e.level, e.equipment
        FROM TemplateExercise te
        JOIN Exercise e ON te.exercise_id = e.id
        WHERE te.template_id = ?
        ORDER BY te.order_index ASC;
      `, [templateId]);

      exercises = tempExs.map(te => ({
        exerciseId: te.exercise_id,
        name: te.name,
        category: te.category,
        iconName: te.icon_name,
        level: te.level,
        equipment: te.equipment,
        targetSets: te.target_sets || undefined,
        targetReps: te.target_reps || undefined,
        restSeconds: te.rest_seconds || undefined,
        sets: seedSetsFor(te.exercise_id, get().getLastPerformance, te.target_sets),
      }));
    }

    const intervalId = startElapsedTimer(set, currentInterval);

    const session: ActiveSessionState = {
      name,
      templateId,
      plannedId,
      exercises,
      startTime: Date.now(),
    };

    set({ activeSession: session, elapsedSeconds: 0, timerIntervalId: intervalId });

    const user = get().user;
    if (user) persistNow(user.id, session);
  },

  startGeneratedWorkout: (workout: any) => {
    const currentInterval = get().timerIntervalId;
    if (currentInterval) clearInterval(currentInterval);

    const exercises: WorkoutExerciseState[] = workout.exercises.map((ex: any) => ({
      exerciseId: ex.exerciseId,
      name: ex.name,
      category: ex.category || '',
      iconName: ex.iconName || 'fitness-center',
      level: ex.level || 'Intermediate',
      equipment: ex.equipment || 'Full Gym',
      targetSets: ex.sets,
      targetReps: ex.reps,
      restSeconds: ex.restSeconds,
      // Seeded from history like any other start, so a generated workout opens
      // with the weights the user last handled rather than a column of zeroes.
      sets: seedSetsFor(ex.exerciseId, get().getLastPerformance, ex.sets),
    }));

    const intervalId = startElapsedTimer(set, currentInterval);

    const session: ActiveSessionState = {
      name: workout.name,
      templateId: null, // It's not a template yet
      exercises,
      startTime: Date.now(),
    };

    set({ activeSession: session, elapsedSeconds: 0, timerIntervalId: intervalId });

    const user = get().user;
    if (user) persistNow(user.id, session);
  },

  addExerciseToSession: (exerciseId: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const db = getDatabase();
    const ex = db.getFirstSync<any>('SELECT * FROM Exercise WHERE id = ?;', [exerciseId]);
    if (!ex) return;
    
    const newExercise: WorkoutExerciseState = {
      exerciseId: ex.id,
      name: ex.name,
      category: ex.category,
      iconName: ex.icon_name,
      level: ex.level,
      equipment: ex.equipment,
      sets: seedSetsFor(ex.id, get().getLastPerformance),
    };
    
    const updated = { ...active, exercises: [...active.exercises, newExercise], lastActivityAt: Date.now() };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  removeExerciseFromSession: (index: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    newExs.splice(index, 1);
    
    const updated = { ...active, exercises: newExs, lastActivityAt: Date.now() };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  replaceExerciseInSession: (index: number, exerciseId: number) => {
    const active = get().activeSession;
    const current = active?.exercises[index];
    if (!active || !current) return;
    const ex = getDatabase().getFirstSync<any>('SELECT * FROM Exercise WHERE id = ?;', [exerciseId]);
    if (!ex) return;

    // The prescription belongs to the slot in the plan, so the substitute inherits it.
    const swapped: WorkoutExerciseState = {
      ...current,
      exerciseId: ex.id, name: ex.name, category: ex.category, iconName: ex.icon_name,
      level: ex.level, equipment: ex.equipment,
      sets: seedSetsFor(ex.id, get().getLastPerformance, current.targetSets ?? current.sets.length),
    };
    const updated = {
      ...active,
      exercises: active.exercises.map((e, i) => (i === index ? swapped : e)),
      lastActivityAt: Date.now(),
    };
    set({ activeSession: updated });
    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  moveExerciseInSession: (index: number, direction: -1 | 1) => {
    const active = get().activeSession;
    if (!active) return;
    const updated = { ...active, exercises: withExerciseMoved(active.exercises, index, direction), lastActivityAt: Date.now() };
    set({ activeSession: updated });
    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  toggleSuperset: (index: number) => {
    const active = get().activeSession;
    if (!active) return;
    const updated = { ...active, exercises: withSupersetToggled(active.exercises, index), lastActivityAt: Date.now() };
    set({ activeSession: updated });
    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  addSetToExercise: (exerciseIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const updated = {
      ...active,
      exercises: withSetAdded(active.exercises, exerciseIndex),
      lastActivityAt: Date.now(),
    };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  removeSetFromExercise: (exerciseIndex: number, setIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const updated = {
      ...active,
      exercises: withSetRemoved(active.exercises, exerciseIndex, setIndex),
      lastActivityAt: Date.now(),
    };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  /**
   * Puts a deleted set back where it was.
   *
   * Deleting a set is one long-press away and destroys logged work, so the UI
   * offers an undo rather than a confirmation dialogue on every tap. That needs
   * reinsertion at the original position with the original values, which
   * addSetToExercise (which appends, seeded from the previous set) cannot do.
   */
  restoreSet: (exerciseIndex: number, setIndex: number, restored: ExerciseSetState) => {
    const active = get().activeSession;
    if (!active) return;

    const updated = {
      ...active,
      exercises: withSetRestored(active.exercises, exerciseIndex, setIndex, restored),
      lastActivityAt: Date.now(),
    };
    set({ activeSession: updated });

    const user = get().user;
    if (user) persistNow(user.id, updated);
  },

  updateSet: (exerciseIndex: number, setIndex: number, fields: Partial<ExerciseSetState>) => {
    const active = get().activeSession;
    if (!active) return;
    
    const exercises = withSetUpdated(active.exercises, exerciseIndex, setIndex, fields);
    // An edit to a set that has since been removed is a no-op, not a crash.
    if (exercises === active.exercises) return;

    const updated = { ...active, exercises, lastActivityAt: Date.now() };
    set({ activeSession: updated });

    const user = get().user;
    if (!user) return;

    // Digits arriving one at a time are coalesced; anything that changes the
    // shape or state of the set -- ticking it off, marking it a warm-up -- is
    // written at once, so what the database holds always agrees with what the
    // user can see they have completed.
    const valueEditOnly = Object.keys(fields).every((k) => k === 'weight' || k === 'reps');
    if (valueEditOnly) persistSoon(user.id, updated);
    else persistNow(user.id, updated);
  },

  cancelWorkout: () => {
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);
    sessionWriter.cancel();
    clearPersistedActiveSession();
    set({ activeSession: null, elapsedSeconds: 0, timerIntervalId: null });
  },

  finishWorkout: (intensityRating: number, notes: string, endedAt?: number) => {
    const active = get().activeSession;
    const user = get().user;
    if (!active || !user) return false;
    // A workout with nothing ticked off would still count as a trained day on the streak.
    if (!hasLoggedWork(active)) return false;
    
    const db = getDatabase();

    // Worked out before this session is written, so it is the suggestion the lifter was given.
    const settings = progressionSettings(user.weightUnit, get().preferences);
    const lifts = active.exercises.map((ex) => ({
      exerciseId: ex.exerciseId, name: ex.name, primaryMuscle: primaryMuscleOf(ex.category), prescribed: ex.targetReps,
    }));
    const suggested = recommendAll(user.id, lifts, settings, active.startTime);
    const duration = endedAt === undefined
      ? Math.max(0, Math.floor((Date.now() - active.startTime) / 1000))
      : Math.max(0, Math.floor((endedAt - active.startTime) / 1000));
    
    // Stop Timer
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);
    
    // Total volume, in kg. Warm-ups excluded: see core/workingSet.ts.
    const totalVolumeKg = active.exercises.reduce(
      (sum, ex) =>
        sum +
        totalVolume(
          ex.sets.map(s => ({ ...s, weight: toDatabaseWeight(s.weight, user.weightUnit) }))
        ),
      0
    );
    
    // The whole session is written as one transaction.
    //
    // This was an INSERT per exercise, per set, plus a record lookup per
    // exercise, each committing separately -- which is the pause the user felt
    // on tapping Done. One commit also means a session can never be left half
    // written if the app dies mid-save.
    // Done on another day than planned: the plan follows, so the day left behind becomes rest.
    if (active.plannedId) movePlannedSession(active.plannedId, toLocalDateStr(new Date(endedAt ?? Date.now())));

    let sessionId = 0;
    // Accumulated inside the transaction, read by the completion screen after it.
    const prList: { exerciseName: string; weight: number; reps: number; isNew: boolean }[] = [];
    let prCount = 0;
    db.withTransactionSync(() => {
      // 1. Save WorkoutSession to SQLite
      const completedAt = new Date(endedAt ?? Date.now()).toISOString();
      const sessionRes = db.runSync(
        `INSERT INTO WorkoutSession (user_id, template_id, name, duration_seconds, volume, intensity_rating, notes, completed_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [user.id, active.templateId, active.name, duration, totalVolumeKg, intensityRating, notes, completedAt]
      );
      sessionId = sessionRes.lastInsertRowId;
    
      // Update last_performed_at for template
      if (active.templateId) {
        db.runSync(
          'UPDATE WorkoutTemplate SET last_performed_at = ? WHERE id = ?;',
          [completedAt, active.templateId]
        );
      }
    
      // PR Check list (we will store the displayed weight for the summary, but save kg in DB)
    
      // 2. Save Exercises and Sets
      active.exercises.forEach((ex, exOrder) => {
        const weRes = db.runSync(
          `INSERT INTO WorkoutExercise
             (workout_session_id, exercise_id, order_index, target_sets, target_reps, rest_seconds, superset_group)
           VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [sessionId, ex.exerciseId, exOrder, ex.targetSets ?? null, ex.targetReps ?? null, ex.restSeconds ?? null, ex.supersetGroup ?? null]
        );
        const weId = weRes.lastInsertRowId;
      
        // Working sets in kg, which is what both the record check and the summary
        // need. Warm-ups are still written to the database -- they are part of the
        // session the user performed -- but take no part in either calculation.
        const workingSetsKg: { weight: number; reps: number }[] = [];

        ex.sets.forEach(set => {
          const kgWeight = toDatabaseWeight(set.weight, user.weightUnit);
          db.runSync(
            `INSERT INTO ExerciseSet (workout_exercise_id, set_index, weight, reps, is_completed, is_warmup, is_failure, is_drop, rpe)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [weId, set.setIndex, kgWeight, set.reps, set.isCompleted ? 1 : 0, set.isWarmup ? 1 : 0, set.isFailure ? 1 : 0, set.isDrop ? 1 : 0, set.rpe ?? null]
          );

          if (isWorkingSet({ ...set, weight: kgWeight })) {
            workingSetsKg.push({ weight: kgWeight, reps: set.reps });
          }
        });

        const rec = suggested.get(ex.exerciseId);
        const straightSets = ex.sets
          .filter((x) => x.isCompleted && !x.isWarmup && !x.isDrop && x.reps > 0)
          .map((x) => ({ weight: toDatabaseWeight(x.weight, user.weightUnit), reps: x.reps }));
        if (rec && straightSets.length > 0) {
          db.runSync(
            `INSERT INTO ProgressionLog
               (user_id, exercise_id, session_id, action, suggested_weight, suggested_reps, previous_weight, reason, followed)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [user.id, ex.exerciseId, sessionId, rec.action, rec.weightKg, rec.reps, rec.previousWeightKg, rec.reason,
              followedSuggestion(rec, straightSets, user.weightUnit) ? 1 : 0]
          );
        }

      // 3. Detect PRs.
      //
      // Judged on every working set against the user's whole history for this
      // exercise, by rep count and by estimated 1RM: see core/oneRepMax.ts. The
      // old check compared only the session's heaviest weight against the
      // heaviest weight ever, so working in a higher rep range could never earn
      // a record no matter how much stronger the user got.
      if (workingSetsKg.length > 0) {
        const history = db.getAllSync<any>(
          'SELECT weight, reps FROM PersonalRecord WHERE user_id = ? AND exercise_id = ?;',
          [user.id, ex.exerciseId]
        );

        const pr = findSessionPr(workingSetsKg, history, {
          quantize: kg => toDisplayWeight(kg, user.weightUnit),
        });

        // The top set of the session, reported either way so the completion
        // screen can show what was done even when it was not a record.
        const topSet = workingSetsKg.reduce((best, s) => (s.weight > best.weight ? s : best));

        if (pr) {
          db.runSync(
            'INSERT INTO PersonalRecord (user_id, exercise_id, weight, reps, e1rm, achieved_at) VALUES (?, ?, ?, ?, ?, ?);',
            [user.id, ex.exerciseId, pr.weight, pr.reps, pr.e1rm, completedAt]
          );
          prCount++;
          prList.push({
            exerciseName: ex.name,
            weight: toDisplayWeight(pr.weight, user.weightUnit),
            reps: pr.reps,
            isNew: true,
          });
        } else {
          prList.push({
            exerciseName: ex.name,
            weight: toDisplayWeight(topSet.weight, user.weightUnit),
            reps: topSet.reps,
            isNew: false,
          });
        }
      }
      });

      if (active.plannedId) {
        db.runSync("UPDATE PlannedSession SET status = 'done', session_id = ? WHERE id = ?;", [sessionId, active.plannedId]);
      }
    });
    
    const next = recommendAll(user.id, lifts, settings);
    const workingSets = active.exercises.reduce((n, ex) => n + ex.sets.filter(isWorkingSet).length, 0);

    sessionWriter.cancel();
    clearPersistedActiveSession();

    // Set completed metrics (total volume here is in kg, completion.tsx will convert it for display)
    set({
      recentCompletedMetrics: {
        sessionId,
        name: active.name,
        durationSeconds: duration,
        totalVolume: totalVolumeKg,
        newPrCount: prCount,
        newPrList: prList,
        intensityRating,
        workingSets,
        next: active.exercises
          .filter((ex) => ex.sets.some(isWorkingSet))
          .map((ex) => ({ exerciseName: ex.name, recommendation: next.get(ex.exerciseId)! })),
      },
      activeSession: null,
      elapsedSeconds: 0,
      timerIntervalId: null,
    });
    return true;
  },

  closeAbandonedSession: () => {
    const active = get().activeSession;
    if (!active) return;

    const outcome = abandonOutcome(active, Date.now());
    if (outcome === 'keep') return;

    if (outcome === 'save') {
      // Saved as ending at the last logged edit, so the hours the app sat open
      // count neither toward the duration nor push the session onto the wrong day.
      // Rated 0, which every rating aggregate already treats as unrated.
      try {
        get().finishWorkout(0, 'Closed automatically after 3 hours without activity.', lastActivityOf(active));
      } catch {
        // Leave the session in place rather than lose logged sets; the user can
        // still finish it by hand.
        return;
      }
    } else {
      get().cancelWorkout();
    }
    set({ abandonedSessionNotice: { name: active.name, outcome } });
  },

  dismissAbandonedSessionNotice: () => set({ abandonedSessionNotice: null }),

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

    const exceptions = readScheduleExceptions();
    const started = startedOn(user.id);
    const { current, longest } = computeStreak(todayStr, days, hasSession, STREAK_LOOKBACK_DAYS, exceptions);
    const week = buildWeekStrip({
      todayStr,
      scheduledDays: days,
      hasSession,
      ratingFor: (d) => ratings.get(d) ?? 0,
      exceptions,
    }).map((d) => (d.status === 'missed' && d.date < started ? { ...d, status: 'rest' as const } : d));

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
      exceptions: readScheduleExceptions(),
    });
    const started = startedOn(user.id);
    for (const d of calendarGrid) if (d.status === 'missed' && d.date < started) d.status = 'rest';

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

  getDataToken: () => {
    try {
      const db = getDatabase();
      // total_changes() counts rows this connection has written; data_version
      // moves when another connection commits -- the native step tracker holds
      // its own. Together they cover every way this database can change.
      const mine = db.getFirstSync<any>('SELECT total_changes() AS n;')?.n ?? 0;
      const theirs = db.getFirstSync<any>('PRAGMA data_version;')?.data_version ?? 0;
      return `${mine}:${theirs}`;
    } catch {
      // An unreadable token must mean "reload", never "reuse stale data".
      return String(Date.now());
    }
  },

  getHomeSummary: () => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return { totalSessions: 0, weekVolumeKg: 0, weekSeconds: 0 };

    // Home used to load every session the user had ever completed and filter
    // them in JavaScript for the last seven days, so the work grew with the
    // whole training history to display two numbers. Two scalar aggregates
    // instead, bounded by an index on (user_id, completed_at).
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const week = db.getFirstSync<any>(
      `SELECT COALESCE(SUM(volume), 0)           AS volume,
              COALESCE(SUM(duration_seconds), 0) AS seconds
         FROM WorkoutSession
        WHERE user_id = ? AND completed_at IS NOT NULL AND completed_at >= ?;`,
      [user.id, since]
    );

    const total = db.getFirstSync<any>(
      `SELECT COUNT(*) AS n FROM WorkoutSession
        WHERE user_id = ? AND completed_at IS NOT NULL;`,
      [user.id]
    );

    return {
      totalSessions: total?.n ?? 0,
      weekVolumeKg: week?.volume ?? 0,
      weekSeconds: week?.seconds ?? 0,
    };
  },

  getWorkoutDetails: (sessionId: number) => {
    const db = getDatabase();
    
    const session = db.getFirstSync<any>(`
      SELECT id, name, duration_seconds, volume, intensity_rating, notes, completed_at
      FROM WorkoutSession
      WHERE id = ?;
    `, [sessionId]);

    if (!session) return null;

    const exercises = db.getAllSync<any>(`
      SELECT we.id as workout_exercise_id, we.exercise_id, we.target_reps, we.target_sets, we.superset_group,
             e.name, e.category, e.equipment, we.order_index
      FROM WorkoutExercise we
      JOIN Exercise e ON we.exercise_id = e.id
      WHERE we.workout_session_id = ?
      ORDER BY we.order_index ASC;
    `, [sessionId]);

    // One query for every set in the session, rather than one per exercise.
    const setsByExercise = new Map<number, any[]>();
    for (const row of db.getAllSync<any>(`
      SELECT es.workout_exercise_id, es.id, es.set_index, es.weight, es.reps,
             es.is_completed, es.is_warmup, es.is_failure, es.is_drop, es.rpe
      FROM ExerciseSet es
      JOIN WorkoutExercise we ON we.id = es.workout_exercise_id
      WHERE we.workout_session_id = ?
      ORDER BY es.set_index ASC;
    `, [sessionId])) {
      const sets = setsByExercise.get(row.workout_exercise_id) ?? [];
      sets.push(row);
      setsByExercise.set(row.workout_exercise_id, sets);
    }

    return {
      ...session,
      exercises: exercises.map(ex => ({ ...ex, sets: setsByExercise.get(ex.workout_exercise_id) ?? [] })),
    };
  },

  getExercises: () => {
    const db = getDatabase();
    return db.getAllSync<any>('SELECT * FROM Exercise ORDER BY category ASC, name ASC;');
  },

  addCustomExercise: (name, category, equipment = 'Other', level = 'Beginner') => {
    const trimmed = name.trim();
    const muscles = muscleSegments(category).join(', ');
    if (!trimmed || !muscles) throw new Error('A custom exercise needs a name and a muscle group.');
    const db = getDatabase();
    if (db.getFirstSync('SELECT id FROM Exercise WHERE name = ? COLLATE NOCASE;', [trimmed])) {
      throw new Error(`${trimmed} is already in the library.`);
    }
    return db.runSync(
      `INSERT INTO Exercise (name, category, icon_name, is_custom, level, equipment, primary_muscle, secondary_muscle, compound_isolation)
       VALUES (?, ?, 'fitness-center', 1, ?, ?, ?, ?, ?);`,
      [trimmed, muscles, level, equipment, primaryMuscleOf(muscles), secondaryMusclesOf(muscles), compoundIsolationOf(muscles)]
    ).lastInsertRowId;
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
    // Ranked by estimated 1RM rather than raw weight, so the standing record for
    // an exercise is the strongest set the user has produced, not merely the
    // heaviest. Rows written before e1rm existed default to 0; COALESCE falls
    // back to the weight for those so they still rank sensibly.
    return db.getAllSync<any>(`
      SELECT pr.id, pr.exercise_id, e.name as exercise_name,
             pr.weight, pr.reps, pr.e1rm, pr.achieved_at
      FROM PersonalRecord pr
      JOIN Exercise e ON pr.exercise_id = e.id
      WHERE pr.user_id = ?
        AND COALESCE(NULLIF(pr.e1rm, 0), pr.weight) = (
          SELECT MAX(COALESCE(NULLIF(best.e1rm, 0), best.weight)) FROM PersonalRecord best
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
        SELECT we.id, s.completed_at
        FROM WorkoutExercise we
        JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE we.exercise_id = ? AND s.user_id = ? AND s.completed_at IS NOT NULL
        ORDER BY s.completed_at DESC
        LIMIT 1;
      `, [exerciseId, user.id]);

      if (!lastExercise) return null;

      const rows = db.getAllSync<any>(`
        SELECT weight, reps FROM ExerciseSet
        WHERE workout_exercise_id = ? AND is_completed = 1 AND is_warmup = 0
        ORDER BY set_index ASC;
      `, [lastExercise.id]);

      if (rows.length === 0) return null;

      // Each set is kept with the weight it was actually performed at.
      //
      // This used to collapse to one weight -- the heaviest of the session --
      // paired with every set's reps, which produced summaries like
      // "100 kg x 12, 10, 8" for a session where the 12 was done at 70. The
      // per-set shape is also what lets each row in the live session ghost the
      // real number the user is trying to beat.
      const sets = rows.map(r => ({ weight: r.weight as number, reps: r.reps as number }));

      return {
        sets,
        topWeight: sets.reduce((max, s) => (s.weight > max ? s.weight : max), 0),
        performedAt: lastExercise.completed_at as string,
      };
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

    // The builder's prescription is saved with the template. Without this the
    // sets, rep range and rest it worked out were discarded on save, so starting
    // the saved workout produced one set of a flat ten reps and bore no
    // resemblance to what the user had agreed to.
    workout.exercises.forEach((ex: any, index: number) => {
      db.runSync(
        `INSERT INTO TemplateExercise
           (template_id, exercise_id, order_index, target_sets, target_reps, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [templateId, ex.exerciseId, index, ex.sets ?? null, ex.reps ?? null, ex.restSeconds ?? null]
      );
    });
  },

  renameTemplate: (templateId: number, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    getDatabase().runSync('UPDATE WorkoutTemplate SET name = ? WHERE id = ?;', [trimmed, templateId]);
  },

  /**
   * Removes a template.
   *
   * TemplateExercise rows cascade. Completed sessions do not: WorkoutSession's
   * template_id is ON DELETE SET NULL, so deleting a template must never take
   * the user's logged history with it.
   */
  deleteTemplate: (templateId: number) => {
    getDatabase().runSync('DELETE FROM WorkoutTemplate WHERE id = ?;', [templateId]);
  },

  getExerciseProgress: (exerciseId: number) => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return [];

    try {
      // Working sets only, so a session of warm-ups cannot appear as a data
      // point and warm-ups cannot depress a session's top weight.
      const rows = db.getAllSync<any>(`
        SELECT s.id AS session_id, s.completed_at, es.weight, es.reps
        FROM ExerciseSet es
        JOIN WorkoutExercise we ON we.id = es.workout_exercise_id
        JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE we.exercise_id = ? AND s.user_id = ? AND s.completed_at IS NOT NULL
          AND es.is_completed = 1 AND es.is_warmup = 0
        ORDER BY s.completed_at ASC, es.set_index ASC;
      `, [exerciseId, user.id]);

      const bySession = new Map<number, ExerciseProgressPoint>();

      for (const r of rows) {
        const point = bySession.get(r.session_id) ?? {
          date: r.completed_at as string,
          topWeight: 0,
          e1rm: 0,
          volume: 0,
        };
        point.topWeight = Math.max(point.topWeight, r.weight);
        point.e1rm = Math.max(point.e1rm, estimateOneRepMax(r.weight, r.reps));
        point.volume += r.weight * r.reps;
        bySession.set(r.session_id, point);
      }

      return [...bySession.values()];
    } catch {
      return [];
    }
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

    // Sets, reps and rest come across too. A workout with no prescription of its own
    // hands on what was actually done.
    const exercises = db.getAllSync<any>(
      `SELECT we.exercise_id, we.order_index, we.target_sets, we.target_reps, we.rest_seconds,
              (SELECT count(*) FROM ExerciseSet es WHERE es.workout_exercise_id = we.id AND es.is_completed = 1 AND es.is_warmup = 0) AS done
         FROM WorkoutExercise we WHERE we.workout_session_id = ? ORDER BY we.order_index ASC;`,
      [sessionId]
    );

    exercises.forEach((ex: any) => {
      db.runSync(
        `INSERT INTO TemplateExercise (template_id, exercise_id, order_index, target_sets, target_reps, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [templateId, ex.exercise_id, ex.order_index, ex.target_sets ?? (ex.done || null), ex.target_reps, ex.rest_seconds]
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
        SELECT CAST(strftime('%H', timestamp, 'localtime') AS INTEGER) / 2 AS bucket, SUM(steps) AS count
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
