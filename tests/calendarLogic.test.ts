/**
 * Regression tests for workout scheduling: rest days, missed days, make-up
 * workouts, and the Monday-anchored grid padding.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDay, gridBounds, buildCalendarGrid } from '../src/core/calendarLogic.ts';

// Pinned to Asia/Kolkata (UTC+5:30): every bug these tests cover is invisible in UTC.
//
// This sits *below* the imports deliberately. ES module imports are hoisted, so an
// assignment written above them still executes after every import has evaluated —
// placing it first would only look like it guaranteed ordering. It works because
// Node re-reads TZ (via tzset) on each date operation, and no Date that matters is
// constructed until the tests themselves run, long after module evaluation.
process.env.TZ = 'Asia/Kolkata';


// The app stores scheduled days using JS getDay(): 0 = Sunday .. 6 = Saturday.
// The Settings screen's default of "1,3,5" is Mon/Wed/Fri.
const MON_WED_FRI = [1, 3, 5];

// 2026-09-07 is a Monday.
const MONDAY = '2026-09-07';
const TUESDAY = '2026-09-08';
const WEDNESDAY = '2026-09-09';
const SUNDAY = '2026-09-13';

test('a scheduled day in the past with no workout is missed', () => {
  assert.equal(classifyDay(MONDAY, WEDNESDAY, MON_WED_FRI, false), 'missed');
});

test('an unscheduled day with no workout is a rest day, never missed', () => {
  assert.equal(classifyDay(TUESDAY, WEDNESDAY, MON_WED_FRI, false), 'rest');
  assert.equal(classifyDay(SUNDAY, '2026-09-20', MON_WED_FRI, false), 'rest');
});

test('today is never marked missed, even when scheduled and unworked', () => {
  // The day is not over yet.
  assert.equal(classifyDay(MONDAY, MONDAY, MON_WED_FRI, false), 'rest');
});

test('a future scheduled day is not missed', () => {
  assert.equal(classifyDay(WEDNESDAY, MONDAY, MON_WED_FRI, false), 'rest');
});

test('a workout on a scheduled day is completed; on a rest day it is a make-up', () => {
  assert.equal(classifyDay(MONDAY, SUNDAY, MON_WED_FRI, true), 'completed');
  assert.equal(classifyDay(TUESDAY, SUNDAY, MON_WED_FRI, true), 'makeup');
});

test('a logged session counts as completed even with a zero intensity rating', () => {
  // Regression: status keyed off `rating > 0`, so sessions stored with the column
  // default of 0 were rendered as missed days despite the workout existing.
  const grid = buildCalendarGrid({
    startStr: MONDAY,
    endStr: MONDAY,
    todayStr: SUNDAY,
    scheduledDays: MON_WED_FRI,
    sessionsByDate: new Map([[MONDAY, { name: 'Push Day', intensity_rating: 0 }]]),
  });
  const day = grid.find(d => d.date === MONDAY)!;
  assert.equal(day.status, 'completed');
  assert.equal(day.workoutName, 'Push Day');
});

test('an empty schedule marks every unworked day as rest', () => {
  for (const d of [MONDAY, TUESDAY, SUNDAY]) {
    assert.equal(classifyDay(d, '2026-09-30', [], false), 'rest');
  }
});

test('a schedule of every day marks every past unworked day as missed', () => {
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  for (const d of [MONDAY, TUESDAY, SUNDAY]) {
    assert.equal(classifyDay(d, '2026-09-30', everyDay, false), 'missed');
  }
});

test('grid pads out to whole Monday-to-Sunday weeks', () => {
  // Wed 2026-09-09 to Thu 2026-09-17 pads back to Mon 09-07 and out to Sun 09-20.
  const { gridStart, gridEnd } = gridBounds('2026-09-09', '2026-09-17');
  assert.equal(gridStart, '2026-09-07');
  assert.equal(gridEnd, '2026-09-20');
});

test('a range already aligned to Mon-Sun is not padded', () => {
  const { gridStart, gridEnd } = gridBounds('2026-09-07', '2026-09-13');
  assert.equal(gridStart, '2026-09-07');
  assert.equal(gridEnd, '2026-09-13');
});

test('a Sunday start pads back six days, not forward', () => {
  const { gridStart } = gridBounds('2026-09-13', '2026-09-13');
  assert.equal(gridStart, '2026-09-07');
});

test('the grid is always a whole number of weeks and starts on a Monday', () => {
  for (const [start, end] of [
    ['2026-09-07', '2026-09-13'],
    ['2026-08-09', '2026-09-07'],
    ['2026-06-10', '2026-09-07'],
    ['2026-12-28', '2027-01-03'],
  ]) {
    const grid = buildCalendarGrid({
      startStr: start,
      endStr: end,
      todayStr: '2026-09-07',
      scheduledDays: MON_WED_FRI,
      sessionsByDate: new Map(),
    });
    assert.equal(grid.length % 7, 0, `${start}..${end} produced ${grid.length} cells`);
    assert.equal(new Date(`${grid[0].date}T12:00:00`).getDay(), 1, 'grid must start on a Monday');
  }
});

test('padding days are muted and in-range days are not', () => {
  const grid = buildCalendarGrid({
    startStr: '2026-09-09',
    endStr: '2026-09-17',
    todayStr: '2026-09-17',
    scheduledDays: MON_WED_FRI,
    sessionsByDate: new Map(),
  });
  assert.equal(grid.find(d => d.date === '2026-09-07')!.isMuted, true);
  assert.equal(grid.find(d => d.date === '2026-09-09')!.isMuted, false);
  assert.equal(grid.find(d => d.date === '2026-09-17')!.isMuted, false);
  assert.equal(grid.find(d => d.date === '2026-09-20')!.isMuted, true);
});

test('the grid spans a year boundary without gaps or repeats', () => {
  const grid = buildCalendarGrid({
    startStr: '2026-12-28',
    endStr: '2027-01-03',
    todayStr: '2027-01-03',
    scheduledDays: MON_WED_FRI,
    sessionsByDate: new Map(),
  });
  const dates = grid.map(d => d.date);
  assert.equal(new Set(dates).size, dates.length, 'no duplicate days');
  assert.deepEqual(dates, [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
});

test('exactly one cell is flagged as today', () => {
  const grid = buildCalendarGrid({
    startStr: '2026-08-09',
    endStr: '2026-09-07',
    todayStr: '2026-09-07',
    scheduledDays: MON_WED_FRI,
    sessionsByDate: new Map(),
  });
  assert.equal(grid.filter(d => d.isToday).length, 1);
});
