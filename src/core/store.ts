import { create } from 'zustand';
import { getDatabase, initDatabase } from '../database/database';
import { toDatabaseWeight } from '../utils/unitConversion';

export interface UserProfile {
  id: number;
  username: string;
  avatarUri: string | null;
  weightUnit: string;
  biometricEnabled: boolean;
  pinCode: string | null;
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
  
  // Actions
  bootstrap: () => void;
  registerUser: (username: string, avatarUri: string | null) => UserProfile;
  saveUserStats: (age: number, weight: number, height: number, experience: string) => void;
  logoutUser: () => void;
  updateUserSettings: (weightUnit: string, biometricEnabled: boolean) => void;
  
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
  getHeatmapData: () => number[];
  getWorkoutQualityDashboardData: () => any;
  getHistory: () => any[];
  getWorkoutDetails: (sessionId: number) => any;
  getExercises: () => any[];
  addCustomExercise: (name: string, category: string) => void;
  getPersonalRecords: () => any[];
}

export const useStore = create<FitConnectStore>((set, get) => ({
  user: null,
  activeSession: null,
  elapsedSeconds: 0,
  timerIntervalId: null,
  recentCompletedMetrics: null,
  latestStats: null,
  needsStatsUpdate: false,

  bootstrap: () => {
    initDatabase();
    const db = getDatabase();
    
    // Check if user exists
    const users = db.getAllSync<any>('SELECT * FROM User LIMIT 1;');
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
        }
      });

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
    try { db.runSync('DELETE FROM User;'); } catch (e) {}
    try { db.runSync('DELETE FROM UserStats;'); } catch (e) {}
    try { db.runSync('DELETE FROM WorkoutSession;'); } catch (e) {}
    try { db.runSync('DELETE FROM PersonalRecord;'); } catch (e) {}
    set({ user: null, activeSession: null, elapsedSeconds: 0, latestStats: null, needsStatsUpdate: false });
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
      
      exercises = tempExs.map(te => ({
        exerciseId: te.exercise_id,
        name: te.name,
        category: te.category,
        iconName: te.icon_name,
        level: te.level,
        equipment: te.equipment,
        sets: [
          { setIndex: 0, weight: 135, reps: 10, isCompleted: false, isWarmup: false, isFailure: false }
        ]
      }));
    }

    const intervalId = setInterval(() => {
      set(state => ({ elapsedSeconds: state.elapsedSeconds + 1 }));
    }, 1000);

    set({
      activeSession: {
        name,
        templateId,
        exercises,
        startTime: Date.now(),
      },
      elapsedSeconds: 0,
      timerIntervalId: intervalId,
    });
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

    const intervalId = setInterval(() => {
      set(state => ({ elapsedSeconds: state.elapsedSeconds + 1 }));
    }, 1000);

    set({
      activeSession: {
        name: workout.name,
        templateId: null, // It's not a template yet
        exercises,
        startTime: Date.now(),
      },
      elapsedSeconds: 0,
      timerIntervalId: intervalId,
    });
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
      sets: [
        { setIndex: 0, weight: 135, reps: 10, isCompleted: false, isWarmup: false, isFailure: false }
      ]
    };
    
    set({
      activeSession: {
        ...active,
        exercises: [...active.exercises, newExercise]
      }
    });
  },

  removeExerciseFromSession: (index: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    newExs.splice(index, 1);
    
    set({
      activeSession: {
        ...active,
        exercises: newExs
      }
    });
  },

  addSetToExercise: (exerciseIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    const targetEx = newExs[exerciseIndex];
    const prevSet = targetEx.sets[targetEx.sets.length - 1];
    
    const newSet: ExerciseSetState = {
      setIndex: targetEx.sets.length,
      weight: prevSet ? prevSet.weight : 135,
      reps: prevSet ? prevSet.reps : 10,
      isCompleted: false,
      isWarmup: false,
      isFailure: false,
    };
    
    targetEx.sets.push(newSet);
    set({
      activeSession: {
        ...active,
        exercises: newExs
      }
    });
  },

  removeSetFromExercise: (exerciseIndex: number, setIndex: number) => {
    const active = get().activeSession;
    if (!active) return;
    
    const newExs = [...active.exercises];
    const targetEx = newExs[exerciseIndex];
    
    targetEx.sets.splice(setIndex, 1);
    // Re-index sets
    targetEx.sets = targetEx.sets.map((s, i) => ({ ...s, setIndex: i }));
    
    set({
      activeSession: {
        ...active,
        exercises: newExs
      }
    });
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
    
    set({
      activeSession: {
        ...active,
        exercises: newExs
      }
    });
  },

  cancelWorkout: () => {
    const timerId = get().timerIntervalId;
    if (timerId) clearInterval(timerId);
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
        
        const isNewPr = !prevPr || maxWeightInSessionKg > prevPr.weight;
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
    
    // Set completed metrics (total volume here is in kg, completion.tsx will convert it for display)
    set({
      recentCompletedMetrics: {
        sessionId,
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

  getHeatmapData: () => {
    // Returns completed workouts inside the last 30 days
    const db = getDatabase();
    const user = get().user;
    if (!user) return Array(30).fill(0);
    
    const sessions = db.getAllSync<any>(`
      SELECT date(completed_at) as c_date, count(*) as count
      FROM WorkoutSession
      WHERE user_id = ? AND completed_at IS NOT NULL AND completed_at >= date('now', '-30 days')
      GROUP BY c_date;
    `, [user.id]);
    
    // Map last 30 days
    const result = [];
    const dateMap = new Map(sessions.map(s => [s.c_date, Math.min(s.count, 4)]));
    
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().split('T')[0];
      result.push(dateMap.get(dStr) || 0);
    }
    
    return result;
  },

  getWorkoutQualityDashboardData: () => {
    const db = getDatabase();
    const user = get().user;
    if (!user) return null;

    // Current Month calculations
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0); // last day of month

    const startStr = startOfMonth.toISOString().split('T')[0];
    // Adding time to endStr to include the full last day
    const endStr = endOfMonth.toISOString().split('T')[0] + ' 23:59:59';

    // 1. Get all workouts for the current month
    const monthSessions = db.getAllSync<any>(`
      SELECT 
        s.id,
        date(s.completed_at) as c_date,
        s.name,
        s.duration_seconds,
        s.intensity_rating,
        s.notes,
        GROUP_CONCAT(DISTINCT e.primary_muscle) as muscle_groups
      FROM WorkoutSession s
      LEFT JOIN WorkoutExercise we ON s.id = we.workout_session_id
      LEFT JOIN Exercise e ON we.exercise_id = e.id
      WHERE s.user_id = ? AND s.completed_at >= ? AND s.completed_at <= ?
      GROUP BY s.id
      ORDER BY s.completed_at ASC;
    `, [user.id, startStr, endStr]);

    // 2. Aggregate data per day (if multiple workouts, take the one with highest rating)
    const daysInMonth = endOfMonth.getDate();
    const heatmapDays = [];
    let monthTotalRating = 0;
    let monthRatedCount = 0;
    let monthHighestRating = 0;
    
    const sessionMap = new Map();
    monthSessions.forEach(session => {
      const existing = sessionMap.get(session.c_date);
      if (!existing || session.intensity_rating > existing.intensity_rating) {
        sessionMap.set(session.c_date, session);
      }
      if (session.intensity_rating > 0) {
        monthTotalRating += session.intensity_rating;
        monthRatedCount++;
        if (session.intensity_rating > monthHighestRating) {
          monthHighestRating = session.intensity_rating;
        }
      }
    });

    let bestDayObj = null;

    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), i);
      const dStr = d.toISOString().split('T')[0];
      const session = sessionMap.get(dStr);
      
      const dayObj = {
        date: dStr,
        rating: session ? session.intensity_rating : 0,
        workoutName: session ? session.name : '',
        durationSeconds: session ? session.duration_seconds : 0,
        muscleGroups: session && session.muscle_groups ? session.muscle_groups.split(',').filter((m: string) => m).join(', ') : '',
        notes: session ? session.notes : ''
      };
      
      heatmapDays.push(dayObj);

      if (dayObj.rating > 0 && (!bestDayObj || dayObj.rating > bestDayObj.rating)) {
        bestDayObj = dayObj;
      }
    }

    // 3. Get Last 30 Days average (for the top widget)
    const last30Start = new Date();
    last30Start.setDate(last30Start.getDate() - 30);
    const last30StartStr = last30Start.toISOString().split('T')[0];

    const last30Sessions = db.getAllSync<any>(`
      SELECT intensity_rating FROM WorkoutSession 
      WHERE user_id = ? AND completed_at >= ? 
      AND intensity_rating > 0
    `, [user.id, last30StartStr]);
    
    let last30Avg = 0;
    if (last30Sessions.length > 0) {
      last30Avg = last30Sessions.reduce((sum, s) => sum + s.intensity_rating, 0) / last30Sessions.length;
    }

    // 4. Get Previous 30 Days average (for improvement %)
    const prev30Start = new Date();
    prev30Start.setDate(prev30Start.getDate() - 60);
    const prev30StartStr = prev30Start.toISOString().split('T')[0];

    const prev30Sessions = db.getAllSync<any>(`
      SELECT intensity_rating FROM WorkoutSession 
      WHERE user_id = ? AND completed_at >= ? AND completed_at < ?
      AND intensity_rating > 0
    `, [user.id, prev30StartStr, last30StartStr]);
    
    let prev30Avg = 0;
    if (prev30Sessions.length > 0) {
      prev30Avg = prev30Sessions.reduce((sum, s) => sum + s.intensity_rating, 0) / prev30Sessions.length;
    }

    let improvement = 0;
    if (prev30Avg > 0) {
      improvement = ((last30Avg - prev30Avg) / prev30Avg) * 100;
    } else if (last30Avg > 0) {
      improvement = 100;
    }

    const monthAvgRating = monthRatedCount > 0 ? (monthTotalRating / monthRatedCount) : 0;

    return {
      heatmapDays,
      avgRating: last30Avg,
      improvement,
      bestDay: bestDayObj,
      thisMonthWorkouts: monthSessions.length,
      thisMonthAvgRating: monthAvgRating,
      thisMonthHighestRating: monthHighestRating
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
    
    return db.getAllSync<any>(`
      SELECT pr.id, e.name as exercise_name, pr.weight, pr.reps, pr.achieved_at
      FROM PersonalRecord pr
      JOIN Exercise e ON pr.exercise_id = e.id
      WHERE pr.user_id = ?
      ORDER BY pr.achieved_at DESC;
    `, [user.id]);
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
  }
}));
