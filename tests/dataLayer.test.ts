/** The new data layer against real SQLite: migration, plans, sessions, backup and erase. */
process.env.TZ = 'Asia/Kolkata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQLiteDatabase } from './shims/expo-sqlite.ts';
import { useStore } from '../src/core/store.ts';
import { getDatabase } from '../src/database/database.ts';
import { migrateToV2, SYNCABLE_TABLES } from '../src/database/migrations/v2.ts';
import { activatePlan, activeProgram, extendPlan, movePlannedSession, plannedSessions, reschedulePlan, skipPlannedSession } from '../src/data/programs.ts';
import { readBackup, restoreBackup, workoutsCsv } from '../src/data/backup.ts';
import { parseBackup } from '../src/core/backupFormat.ts';
import { deleteSession, muscleLoads, strengthChange, weeklyTotals } from '../src/data/analytics.ts';
import { addMeal, copyDay, listFoods, mealsBetween } from '../src/data/nutrition.ts';
import { listChallenges, startChallenge } from '../src/data/challenges.ts';
import { listTemplates, readTemplate, saveTemplate } from '../src/data/templates.ts';
import { trainingReportHtml } from '../src/data/report.ts';
import { addDaysToDateStr, todayLocalStr } from '../src/utils/dateUtils.ts';

const s = () => useStore.getState();
const today = todayLocalStr();
const count = (t: string) => getDatabase().getFirstSync<any>(`SELECT count(*) AS n FROM ${t};`)!.n;
globalThis.setInterval = (() => 0) as any;

s().bootstrap();
const user = s().registerUser('Asha', null);
s().saveUserStats(24, 61, 165, 'Beginner');

const logAll = (weight: number, reps: number) => {
  s().activeSession!.exercises.forEach((ex, i) => ex.sets.forEach((_, j) => s().updateSet(i, j, { weight, reps, isCompleted: true })));
};

test('the catalogue is intact and secondary muscles are filled in', () => {
  assert.equal(count('Exercise'), 115);
  const bench = getDatabase().getFirstSync<any>("SELECT * FROM Exercise WHERE name = 'Barbell Bench Press';");
  assert.equal(bench.secondary_muscle, 'Triceps, Shoulders');
});

test('a plan schedules four weeks and links to the workout that fulfils it', () => {
  activatePlan(user.id, { goal: 'Strength', experience: 'Beginner', equipment: 'Full Gym', weekdays: [0, 1, 2, 3, 4, 5].filter((d) => d !== (new Date().getDay() + 1) % 7).slice(0, 5).concat(new Date().getDay()).filter((d, i, a) => a.indexOf(d) === i).slice(-4) });
  const p = activeProgram(user.id)!;
  const planned = plannedSessions(p.id);
  assert.equal(planned.length, p.weekdays.length * 4);
  assert.equal(planned[0].date, today);
  assert.equal(listTemplates().length, 4, 'programme days are not mixed in with saved workouts');

  s().startWorkout(planned[0].name, planned[0].templateId, planned[0].id);
  assert.ok(s().activeSession!.exercises.every((e) => e.targetReps && e.targetSets === e.sets.length));
  assert.equal(s().finishWorkout(7, ''), false, 'an empty workout cannot be saved');
  assert.ok(s().activeSession);
  logAll(40, 5);
  assert.equal(s().finishWorkout(7, 'ok'), true);
  assert.equal(plannedSessions(p.id)[0].status, 'done');
  assert.equal(count('ProgressionLog'), s().recentCompletedMetrics!.next.length);
  assert.equal(s().recentCompletedMetrics!.next[0].recommendation.action, 'repeat');
});

test('moving a session ahead changes the schedule; skipping keeps it', () => {
  const p = activeProgram(user.id)!;
  const [, second, third] = plannedSessions(p.id);
  const free = Array.from({ length: 14 }, (_, i) => addDaysToDateStr(today, i + 1)).find((d) => !plannedSessions(p.id, d, d).length)!;
  movePlannedSession(second.id, free);
  assert.equal(plannedSessions(p.id, free, free)[0].id, second.id);
  assert.equal(getDatabase().getFirstSync<any>('SELECT is_scheduled AS v FROM ScheduleException WHERE date = ?;', [free])!.v, 1);
  assert.equal(getDatabase().getFirstSync<any>('SELECT is_scheduled AS v FROM ScheduleException WHERE date = ?;', [second.date])!.v, 0);
  skipPlannedSession(third.id);
  assert.equal(plannedSessions(p.id).find((x) => x.id === third.id)!.status, 'skipped');
});

test('extending and rescheduling keep the session count and number weeks onward', () => {
  let p = activeProgram(user.id)!;
  const before = plannedSessions(p.id).length;
  extendPlan(p);
  p = activeProgram(user.id)!;
  const all = plannedSessions(p.id);
  assert.equal(p.weeks, 8);
  assert.equal(all.length, before + p.weekdays.length * 4);
  assert.equal(all[all.length - 1].week, 8);
  const days = [1, 2, 4, 6].slice(0, p.weekdays.length);
  reschedulePlan(p, days);
  assert.equal(plannedSessions(p.id).length, all.length);
  assert.deepEqual(activeProgram(user.id)!.weekdays, days);
});

test('changing unit mid-workout converts what was typed', () => {
  s().startWorkout('Units', listTemplates()[0].id);
  s().updateSet(0, 0, { weight: 60, reps: 5, isCompleted: true });
  s().updateUserSettings('lbs', false);
  assert.equal(s().activeSession!.exercises[0].sets[0].weight, 132.3);
  s().updateSet(0, 0, { isDrop: false, rpe: 8.5 });
  s().finishWorkout(5, '');
  const row = getDatabase().getFirstSync<any>('SELECT weight, rpe FROM ExerciseSet WHERE is_completed = 1 ORDER BY id DESC LIMIT 1;')!;
  assert.ok(Math.abs(row.weight - 60) < 0.05);
  assert.equal(row.rpe, 8.5);
  s().updateUserSettings('kgs', false);
});

test('templates can be created and edited, and a saved session keeps its prescription', () => {
  const first = readTemplate(listTemplates()[0].id)!;
  const id = saveTemplate(null, 'Mine', first.items.slice(0, 2).map((i) => ({ ...i, sets: 4, reps: '6-8', restSeconds: 90 })));
  const mine = readTemplate(id)!;
  assert.equal(mine.items[0].reps, '6-8');
  saveTemplate(id, 'Mine 2', [...mine.items].reverse());
  assert.equal(readTemplate(id)!.items[0].name, mine.items[1].name);
  s().startWorkout('Mine 2', id);
  logAll(30, 8);
  s().finishWorkout(6, '');
  s().saveSessionAsTemplate(s().recentCompletedMetrics!.sessionId, 'Again');
  const again = readTemplate(getDatabase().getFirstSync<any>("SELECT id FROM WorkoutTemplate WHERE name = 'Again';")!.id)!;
  assert.deepEqual(again.items.map((i) => [i.sets, i.reps, i.restSeconds]), [[4, '6-8', 90], [4, '6-8', 90]]);
});

test('custom exercises validate and reject duplicates', () => {
  s().addCustomExercise('Sled Push', 'Quads, Glutes', 'Other');
  assert.throws(() => s().addCustomExercise('sled push', 'Quads'), /already/);
  assert.equal(count('Exercise'), 116);
});

test('the step goal survives a new body-stats entry', () => {
  s().updateStepGoal(7500);
  s().logBodyweight(62);
  assert.equal(s().getDailyStepMetrics().daily_step_goal, 7500);
  assert.equal(s().latestStats!.weight, 62);
});

test('analytics add up to what was logged', () => {
  const total = getDatabase().getFirstSync<any>('SELECT SUM(volume) AS v, count(*) AS n FROM WorkoutSession;')!;
  const week = weeklyTotals(user.id, 4);
  assert.equal(week.length, 4);
  assert.ok(Math.abs(week.reduce((a, w) => a + w.volumeKg, 0) - total.v) < 0.01);
  const muscles = muscleLoads(user.id, today, today);
  assert.ok(Math.abs(muscles.reduce((a, m) => a + m.volumeKg, 0) - total.v) < 0.01);
  assert.equal(strengthChange(user.id), null, 'nothing to compare yet');
});

test('meals, copies and challenges', () => {
  const foods = listFoods();
  assert.ok(foods.length >= 60);
  addMeal(today, 'Lunch', foods[0].id, 2);
  assert.equal(copyDay(today, 3), 3);
  assert.equal(copyDay(today, 3), 0, 'days with meals are left alone');
  assert.equal(mealsBetween(today, addDaysToDateStr(today, 3)).length, 4);
  startChallenge('sessions', 8, 30);
  assert.equal(listChallenges()[0].progress, count('WorkoutSession'));
});

test('exports describe the data', () => {
  const csv = workoutsCsv('kgs');
  assert.match(csv.split('\n')[0], /Unit/);
  assert.equal(csv.trim().split('\n').length - 1, count('ExerciseSet'));
  const html = trainingReportHtml({ userId: user.id, name: 'Asha <b>', unit: 'kgs', goal: 'Strength', records: s().getPersonalRecords() });
  assert.ok(html.includes('Asha &lt;b&gt;'));
  assert.ok(!html.includes('NaN') && !html.includes('undefined'));
});

test('every owned row has a stable id, and deletions leave a tombstone', () => {
  for (const t of SYNCABLE_TABLES) {
    const r = getDatabase().getFirstSync<any>(`SELECT count(*) AS n, count(DISTINCT uuid) AS u FROM ${t};`)!;
    assert.equal(r.n, r.u, t);
  }
  const before = count('Tombstone');
  const last = getDatabase().getFirstSync<any>('SELECT id FROM WorkoutSession ORDER BY id DESC LIMIT 1;')!.id;
  const prs = count('PersonalRecord');
  deleteSession(last);
  assert.ok(count('Tombstone') > before + 1, 'cascaded rows are recorded too');
  assert.ok(count('PersonalRecord') <= prs);
});

test('backup, erase, restore gives back exactly the same data', () => {
  const dump = () => readBackup().tables;
  const before = dump();
  const file = JSON.stringify(readBackup());
  s().logoutUser();
  assert.equal(count('User') + count('WorkoutSession') + count('DailySteps') + count('Challenge'), 0);
  assert.equal(count('Exercise'), 115, 'custom exercises are gone, the library is not');
  assert.equal(listTemplates().length, 4);
  restoreBackup(parseBackup(file, 2));
  const after = dump();
  for (const table of Object.keys(before)) assert.deepEqual(after[table], before[table], table);
  s().bootstrap();
  assert.equal(s().user!.username, 'Asha');
  assert.equal(count('Exercise'), 116);
});

test('damaged, foreign, newer and old partial files are refused and change nothing', () => {
  const good = readBackup();
  const before = JSON.stringify(good.tables);
  assert.throws(() => parseBackup('nope', 2), /not a FitConnect backup/);
  assert.throws(() => parseBackup('{}', 2), /not a FitConnect backup/);
  assert.throws(() => parseBackup(JSON.stringify({ version: '1.1', sessions: [], personalRecords: [] }), 2), /older version/);
  assert.throws(() => parseBackup(JSON.stringify({ ...good, schemaVersion: 99 }), 2), /newer version/);
  const tampered = structuredClone(good);
  tampered.tables.User[0].username = 'X';
  assert.throws(() => parseBackup(JSON.stringify(tampered), 2), /changed or cut short/);
  const orphaned = structuredClone(good);
  orphaned.tables.WorkoutSession = [];
  assert.throws(() => restoreBackup(orphaned), /missing/);
  assert.equal(JSON.stringify(readBackup().tables), before);
});

test('an existing install upgrades in place without losing a row', () => {
  const db = new SQLiteDatabase() as any;
  db.execSync(`
    CREATE TABLE User (id INTEGER PRIMARY KEY, username TEXT);
    CREATE TABLE UserStats (id INTEGER PRIMARY KEY, user_id INTEGER, weight REAL, logged_at TEXT);
    CREATE TABLE Exercise (id INTEGER PRIMARY KEY, name TEXT UNIQUE, category TEXT, secondary_muscle TEXT DEFAULT '');
    CREATE TABLE WorkoutTemplate (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE TemplateExercise (id INTEGER PRIMARY KEY, template_id INTEGER, order_index INTEGER);
    CREATE TABLE WorkoutSession (id INTEGER PRIMARY KEY, user_id INTEGER, volume REAL);
    CREATE TABLE WorkoutExercise (id INTEGER PRIMARY KEY, workout_session_id INTEGER);
    CREATE TABLE ExerciseSet (id INTEGER PRIMARY KEY, workout_exercise_id INTEGER, weight REAL);
    CREATE TABLE PersonalRecord (id INTEGER PRIMARY KEY, weight REAL);
    CREATE TABLE DailySteps (id INTEGER PRIMARY KEY, date TEXT UNIQUE, steps INTEGER);
    CREATE TABLE StepEvents (id INTEGER PRIMARY KEY, timestamp TEXT);
    CREATE TABLE ActiveSession (id INTEGER PRIMARY KEY);
    CREATE TABLE MovementSessions (id INTEGER PRIMARY KEY);
    INSERT INTO User VALUES (1, 'Old'); INSERT INTO WorkoutSession VALUES (1, 1, 5120.5); INSERT INTO ExerciseSet VALUES (1, 1, 62.5), (2, 1, 65);
    INSERT INTO Exercise VALUES (1, 'Barbell Row', 'Upper Back, Biceps', '');
  `);
  migrateToV2(db);
  migrateToV2(db); // safe to repeat after an interrupted upgrade
  assert.equal(db.getFirstSync('SELECT volume FROM WorkoutSession;').volume, 5120.5);
  assert.equal(db.getAllSync('SELECT * FROM ExerciseSet WHERE uuid IS NOT NULL;').length, 2);
  assert.equal(db.getFirstSync('SELECT secondary_muscle AS m FROM Exercise;').m, 'Biceps');
  db.runSync("INSERT INTO DailySteps (date, steps) VALUES ('2026-01-01', 10) ON CONFLICT(date) DO UPDATE SET steps = steps + 10;");
  assert.ok(db.getFirstSync('SELECT uuid FROM DailySteps;').uuid);
});
