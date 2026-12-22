/**
 * A year-shaped training history, driven only through the store's public actions.
 *
 * Its output was recorded once from the code as it stood before the production
 * rebuild (tests/fixtures/baseline.json). Replaying it against the current code is
 * how we know volume, records, streaks, day status, ghosts and the Smart Builder
 * still give the same answers.
 */
const RealDate = globalThis.Date;

let nowMs = 0;
let seed = 1;

const installClock = () => {
  class FakeDate extends RealDate {
    constructor(...a: any[]) {
      if (a.length === 0) super(nowMs);
      else super(...(a as [any]));
    }
    static now() {
      return nowMs;
    }
  }
  globalThis.Date = FakeDate as any;
  Math.random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  globalThis.setInterval = (() => 0) as any;
};

const DAY = 86400000;
const pick = (o: any, keys: string[]) => Object.fromEntries(keys.map((k) => [k, o?.[k] ?? null]));

export const runScenario = (useStore: any, WorkoutBuilderEngine: any, getDatabase: any) => {
  installClock();
  const out: any = { finishes: [], ghosts: [], builder: [] };
  const s = () => useStore.getState();
  const start = RealDate.UTC(2026, 5, 1, 13, 0, 0); // Mon 1 Jun 2026, 18:30 IST
  nowMs = start;

  s().bootstrap();
  s().registerUser('Test Lifter', null);
  s().saveUserStats(27, 74.5, 178, 'Intermediate');

  const templates = getDatabase().getAllSync('SELECT id, name FROM WorkoutTemplate ORDER BY id;') as any[];
  const byName = Object.fromEntries((s().getExercises() as any[]).map((e) => [e.name, e.id]));

  const logSession = (dayOffset: number, fn: () => void, rating: number, notes = '') => {
    nowMs = start + dayOffset * DAY;
    fn();
    const active = s().activeSession;
    active.exercises.forEach((ex: any, exIdx: number) => {
      const last = s().getLastPerformance(ex.exerciseId);
      out.ghosts.push([dayOffset, ex.name, last]);
      while (s().activeSession.exercises[exIdx].sets.length < 4) s().addSetToExercise(exIdx);
      s().updateSet(exIdx, 0, { weight: 20, reps: 10, isWarmup: true, isCompleted: true });
      for (let i = 1; i < 4; i++) {
        const base = 40 + exIdx * 7.5 + Math.floor(dayOffset / 9) * 2.5;
        s().updateSet(exIdx, i, { weight: base + (i === 3 ? 2.5 : 0), reps: 11 - i - (dayOffset % 3), isCompleted: !(dayOffset % 5 === 0 && i === 3) });
      }
    });
    nowMs += 55 * 60000;
    s().finishWorkout(rating, notes, nowMs);
    const m = s().recentCompletedMetrics;
    out.finishes.push(pick(m, ['name', 'durationSeconds', 'totalVolume', 'newPrCount', 'newPrList', 'intensityRating']));
  };

  // Mon/Wed/Fri with gaps, make-ups and doubles.
  [0, 2, 4, 7, 9, 12, 14, 16, 18, 21, 25, 28, 30, 32, 33, 35, 37, 39, 42, 44, 46, 49, 51, 53, 56, 58, 60, 63, 65, 67].forEach((d, i) => {
    const t = templates[i % templates.length];
    logSession(d, () => s().startWorkout(t.name, t.id), 1 + ((i * 7) % 10), i % 4 === 0 ? 'note' : '');
  });

  // Same lifts in pounds: conversion and false-record protection.
  s().updateUserSettings('lbs', false);
  logSession(70, () => s().startWorkout('Pounds', templates[0].id), 8);
  logSession(71, () => s().startWorkout('Pounds again', templates[0].id), 6);
  s().updateUserSettings('kgs', false);

  for (const bodyPart of ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Full Body'])
    for (const [experience, intensity, equipment, durationMinutes] of [
      ['Beginner', 'Light', ['Bodyweight'], 15],
      ['Intermediate', 'Moderate', ['Full Gym'], 45],
      ['Advanced', 'High', ['Dumbbell', 'Barbell'], 60],
      ['Expert', 'Extreme', ['Full Gym'], 90],
    ] as const) {
      const muscles: Record<string, string[]> = {
        Chest: ['Chest'], Back: ['Upper Back', 'Lower Back', 'Traps'], Shoulders: ['Shoulders', 'Rear Delts'],
        Legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], Arms: ['Biceps', 'Triceps', 'Forearms'], Core: ['Core', 'Obliques'], 'Full Body': ['Full Body'],
      };
      out.builder.push(WorkoutBuilderEngine.generate({ bodyPart, muscleFocus: muscles[bodyPart], experience, intensity, equipment: [...equipment], durationMinutes }));
    }

  // A generated workout, abandoned overnight with work in it.
  nowMs = start + 73 * DAY;
  s().startGeneratedWorkout(out.builder[1]);
  s().updateSet(0, 0, { weight: 30, reps: 12, isCompleted: true });
  const removed = { ...s().activeSession.exercises[0].sets[1] };
  s().removeSetFromExercise(0, 1);
  s().restoreSet(0, 1, removed);
  nowMs += 10 * 3600000;
  s().closeAbandonedSession();
  out.abandoned = s().abandonedSessionNotice;
  // ...and one with none.
  s().startWorkout('Empty', null);
  nowMs += 4 * 3600000;
  s().closeAbandonedSession();
  out.discarded = s().abandonedSessionNotice;

  out.history = s().getHistory().map((h: any) => pick(h, ['name', 'duration_seconds', 'volume', 'intensity_rating', 'completed_at']));
  out.streak = s().getStreakData();
  out.streakDaily = s().getStreakData([0, 1, 2, 3, 4, 5, 6]);
  out.calendar = s().getAdvancedCalendarData('2026-07-15', '2026-08-13');
  out.records = s().getPersonalRecords().map((r: any) => pick(r, ['exercise_name', 'weight', 'reps', 'e1rm', 'achieved_at']));
  out.home = s().getHomeSummary();
  out.progress = ['Barbell Bench Press', 'Barbell Back Squat', 'Pull-Up', 'Barbell Row'].map((n) => s().getExerciseProgress(byName[n]));
  const details = s().getWorkoutDetails(5);
  out.detail = {
    ...pick(details, ['name', 'duration_seconds', 'volume', 'intensity_rating', 'completed_at']),
    exercises: details.exercises.map((e: any) => ({
      ...pick(e, ['exercise_id', 'name', 'category', 'equipment', 'order_index']),
      sets: e.sets.map((x: any) => pick(x, ['set_index', 'weight', 'reps', 'is_completed', 'is_warmup', 'is_failure'])),
    })),
  };
  out.exercises = (s().getExercises() as any[]).map((e) => pick(e, ['name', 'category', 'level', 'equipment', 'primary_muscle', 'compound_isolation', 'is_custom']));
  out.templates = getDatabase().getAllSync(
    `SELECT t.name, t.description, t.category, group_concat(e.name, '|') AS ex FROM WorkoutTemplate t
     JOIN TemplateExercise te ON te.template_id = t.id JOIN Exercise e ON e.id = te.exercise_id
     WHERE t.id <= 4 GROUP BY t.id ORDER BY t.id;`,
  );
  return JSON.parse(JSON.stringify(out));
};
