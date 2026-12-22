import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, planDates, defaultWeekdays, GOALS, EQUIPMENT_ACCESS, PROGRAMMES } from '../src/core/programPlan.ts';
import { comprehensiveExercises } from '../src/database/catalog.ts';
import { matchesEquipment } from '../src/core/equipmentFilter.ts';
import { nutritionTargets, shoppingList } from '../src/core/nutrition.ts';
import { challengeState, workoutMilestones } from '../src/core/challenges.ts';
import { parseLocalDateStr } from '../src/utils/dateUtils.ts';

const levels = ['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const;
const byName = new Map(comprehensiveExercises.map((e) => [e.name, e]));

test('every combination of answers gives a full, coherent plan from real exercises', () => {
  for (const { value: goal } of GOALS) for (const experience of levels) for (const kit of EQUIPMENT_ACCESS) for (const n of [2, 3, 4, 5, 6]) {
    const label = `${goal}/${experience}/${kit.value}/${n}`;
    const plan = buildPlan({ goal, experience, equipment: kit.value, weekdays: defaultWeekdays(n) }, comprehensiveExercises);
    assert.equal(plan.days.length, n, label);
    assert.equal(new Set(plan.days.map((d) => d.weekday)).size, n, label);
    for (const day of plan.days) {
      assert.ok(day.exercises.length >= 3, `${label} ${day.name} has ${day.exercises.length}`);
      assert.equal(new Set(day.exercises.map((e) => e.name)).size, day.exercises.length, label);
      for (const e of day.exercises) {
        const ex = byName.get(e.name);
        assert.ok(ex, `${e.name} is not in the catalogue`);
        assert.ok(matchesEquipment(ex.equipment, kit.categories), `${label}: ${e.name} needs ${ex.equipment}`);
        assert.ok(e.sets >= 2 && e.restSeconds >= 45 && /^\d+(-\d+)?$/.test(e.reps), label);
      }
    }
  }
});

test('beginners are not handed advanced lifts when something easier exists', () => {
  const plan = buildPlan({ goal: 'General Fitness', experience: 'Beginner', equipment: 'Full Gym', weekdays: [1, 3, 5] }, comprehensiveExercises);
  for (const e of plan.days.flatMap((d) => d.exercises)) assert.notEqual(byName.get(e.name)!.level, 'Advanced', e.name);
});

test('four weeks of dates, each on its own weekday, none in the past', () => {
  const dates = planDates([5, 1, 3], '2026-12-22'); // a Tuesday
  assert.equal(dates.length, 12);
  assert.equal(dates[0].date, '2026-12-23');
  assert.equal(new Set(dates.map((d) => d.date)).size, 12);
  const order = [1, 3, 5];
  for (const d of dates) assert.equal(parseLocalDateStr(d.date).getDay(), order[d.dayIndex]);
  assert.deepEqual([...new Set(dates.map((d) => d.week))], [1, 2, 3, 4]);
});

test('impossible schedules are refused', () => {
  assert.throws(() => buildPlan({ goal: 'Strength', experience: 'Beginner', equipment: 'Full Gym', weekdays: [1] }, comprehensiveExercises));
});

test('programme presets are three beginner, three intermediate', () => {
  assert.equal(PROGRAMMES.filter((p) => p.level === 'Beginner').length, 3);
  assert.equal(PROGRAMMES.filter((p) => p.level === 'Intermediate').length, 3);
});

test('nutrition targets never go below maintenance and the macros add up', () => {
  const base = { age: 17, weightKg: 60, heightCm: 170, trainingDays: 3, sex: null };
  const steady = nutritionTargets({ ...base, goal: 'General Fitness' });
  const gain = nutritionTargets({ ...base, goal: 'Muscle Gain' });
  assert.equal(gain.kcal, steady.kcal + 250);
  assert.equal(nutritionTargets({ ...base, goal: 'Strength' }).kcal, steady.kcal);
  assert.ok(Math.abs(gain.protein * 4 + gain.carbs * 4 + gain.fat * 9 - gain.kcal) < 20);
});

test('the shopping list merges the same food across days', () => {
  const list = shoppingList([{ name: 'Oats', portion: '1/2 cup', grams: 40, servings: 1 }, { name: 'Oats', portion: '1/2 cup', grams: 40, servings: 2 }]);
  assert.deepEqual(list, [{ name: 'Oats', portion: '1/2 cup', servings: 3, grams: 120 }]);
});

test('challenge status follows the dates and the data', () => {
  const c = { target: 10, start_date: '2026-12-01', end_date: '2026-12-10' };
  assert.equal(challengeState(c, 4, '2026-12-05').status, 'active');
  assert.equal(challengeState(c, 4, '2026-12-05').daysLeft, 6);
  assert.equal(challengeState(c, 4, '2026-12-05').pace, 0.5);
  assert.equal(challengeState(c, 10, '2026-12-05').status, 'complete');
  assert.equal(challengeState(c, 4, '2026-12-11').status, 'ended');
});

test('milestones report the day they were reached', () => {
  const m = workoutMilestones(['2026-01-01', '2026-01-03', '2026-01-05', '2026-01-07', '2026-01-09'], '2026-01-10');
  assert.equal(m.find((x) => x.title === '5 workouts')!.reachedOn, '2026-01-09');
  assert.equal(m.find((x) => x.title === '10 workouts')!.remaining, 5);
  assert.equal(m.find((x) => x.title === 'One month in')!.reachedOn, null);
});
