/**
 * Tests for streak counting and the current-week strip.
 *
 * The rule that matters here, and that a generic "every single day" streak does
 * not have: this app schedules rest days, so resting on a non-scheduled day must
 * keep the streak alive. Only a missed *scheduled* day breaks it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStreak, buildWeekStrip, weekProgress, streakMessage } from '../src/core/streak.ts';

// Pinned to Asia/Kolkata (UTC+5:30): every date bug in this codebase is invisible
// in UTC. Placed below the imports because ES imports are hoisted, so an
// assignment above them would still run afterwards; Node re-reads TZ per date
// operation and no Date that matters exists until the tests run.
process.env.TZ = 'Asia/Kolkata';

/** Mon/Wed/Fri, matching the app's default schedule. */
const MWF = [1, 3, 5];

/** 2026-09-28 is a Monday. */
const MONDAY = '2026-09-28';

const sessionsOn = (dates: string[]) => (d: string) => dates.includes(d);

test('a scheduled day trained keeps the streak, rest days pass through', () => {
  // Mon 21, Wed 23, Fri 25 trained; Mon 28 trained too.
  const trained = ['2026-09-21', '2026-09-23', '2026-09-25', '2026-09-28'];
  const { current } = computeStreak(MONDAY, MWF, sessionsOn(trained));
  // The run reaches back past the 21st through Sat 19 and Sun 20, which are rest
  // days, and stops at Fri 18 (scheduled, untrained). 19th to 28th is 10 days.
  assert.equal(current, 10);
});

test('resting on a non-scheduled day does not break the streak', () => {
  // Nothing on Tue/Thu/Sat/Sun, which is exactly what the plan asks for.
  const trained = ['2026-09-23', '2026-09-25', '2026-09-28'];
  const { current } = computeStreak(MONDAY, MWF, sessionsOn(trained));
  assert.ok(current >= 6, `expected the rest days to pass through, got ${current}`);
});

test('a missed scheduled day breaks the streak', () => {
  // Friday the 25th was scheduled and skipped.
  const trained = ['2026-09-21', '2026-09-23', '2026-09-28'];
  const { current } = computeStreak(MONDAY, MWF, sessionsOn(trained));
  // Run is Sat 26, Sun 27, Mon 28 -> 3. The 25th stops it.
  assert.equal(current, 3);
});

test('today being scheduled but not yet trained does not break the streak', () => {
  // This is the case that matters most: at 6am on a training day the user has
  // not trained yet, and the number must not collapse to zero.
  const trained = ['2026-09-23', '2026-09-25'];
  const { current } = computeStreak(MONDAY, MWF, sessionsOn(trained));
  assert.ok(current > 0, 'a pending training day must not zero the streak');
  // Tue 22 (rest) through Sun 27 is 6 days; today is pending and does not add,
  // and the run stops at Mon 21, which was scheduled and untrained.
  assert.equal(current, 6);
});

test('training today extends the streak by one', () => {
  const without = computeStreak(MONDAY, MWF, sessionsOn(['2026-09-23', '2026-09-25'])).current;
  const withToday = computeStreak(
    MONDAY,
    MWF,
    sessionsOn(['2026-09-23', '2026-09-25', '2026-09-28']),
  ).current;
  assert.equal(withToday, without + 1);
});

test('a user who has never trained has no streak', () => {
  const { current, longest } = computeStreak(MONDAY, MWF, () => false);
  assert.equal(current, 0);
  assert.equal(longest, 0);
});

test('rest days extend a streak but cannot start one', () => {
  // No scheduled days means nothing can ever be missed, but with no session
  // logged there is no streak to extend: the answer is 0, not the whole window.
  assert.equal(computeStreak(MONDAY, [], () => false, 30).current, 0);

  // One session anywhere in the run and the rest days around it now count.
  const { current } = computeStreak(MONDAY, [], sessionsOn(['2026-09-20']), 30);
  assert.equal(current, 30, 'nothing can break the run once it contains a session');
});

test('a brand new user is never shown a streak they did not earn', () => {
  // Sat and Sun are rest days under Mon/Wed/Fri, so a naive rule credits 2 days
  // to someone who has never trained. It must be 0.
  assert.equal(computeStreak(MONDAY, MWF, () => false).current, 0);
  assert.equal(computeStreak('2026-09-27', MWF, () => false).current, 0);
});

test('longest is never smaller than current', () => {
  const trained = ['2026-09-21', '2026-09-23', '2026-09-25', '2026-09-28'];
  const { current, longest } = computeStreak(MONDAY, MWF, sessionsOn(trained));
  assert.ok(longest >= current, `longest ${longest} < current ${current}`);
});

test('the week strip is Monday anchored and seven days long', () => {
  const week = buildWeekStrip({ todayStr: MONDAY, scheduledDays: MWF, hasSession: () => false });
  assert.equal(week.length, 7);
  assert.equal(week[0].dayOfWeek, 1, 'first cell must be Monday');
  assert.equal(week[6].dayOfWeek, 0, 'last cell must be Sunday');
  assert.equal(week[0].date, MONDAY);
});

test('a Sunday still lands in the week that began the previous Monday', () => {
  const sunday = '2026-09-27';
  const week = buildWeekStrip({ todayStr: sunday, scheduledDays: MWF, hasSession: () => false });
  assert.equal(week[0].date, '2026-09-21');
  assert.equal(week[6].date, sunday);
});

test('week strip classifies every state correctly', () => {
  // Today is Wednesday the 30th. Mon trained, Tue rest, Wed pending,
  // Thu/Sat/Sun upcoming rest, Fri upcoming and scheduled.
  const wednesday = '2026-09-30';
  const week = buildWeekStrip({
    todayStr: wednesday,
    scheduledDays: MWF,
    hasSession: sessionsOn(['2026-09-28']),
  });
  const byDate = Object.fromEntries(week.map((d) => [d.date, d.status]));

  assert.equal(byDate['2026-09-28'], 'done');
  assert.equal(byDate['2026-09-29'], 'rest');
  assert.equal(byDate['2026-09-30'], 'today');
  assert.equal(byDate['2026-10-01'], 'rest');
  assert.equal(byDate['2026-10-02'], 'upcoming', 'a future scheduled day is upcoming, not missed');
});

test('a past scheduled day with no session is missed, a past rest day is not', () => {
  const friday = '2026-10-02';
  const week = buildWeekStrip({ todayStr: friday, scheduledDays: MWF, hasSession: () => false });
  const byDate = Object.fromEntries(week.map((d) => [d.date, d.status]));
  assert.equal(byDate['2026-09-28'], 'missed');
  assert.equal(byDate['2026-09-30'], 'missed');
  assert.equal(byDate['2026-09-29'], 'rest');
  assert.equal(byDate['2026-10-01'], 'rest');
});

test('a workout on a rest day counts as done, not as a bonus miss', () => {
  const week = buildWeekStrip({
    todayStr: '2026-09-30',
    scheduledDays: MWF,
    hasSession: sessionsOn(['2026-09-29']),
  });
  assert.equal(week.find((d) => d.date === '2026-09-29')?.status, 'done');
});

test('week progress counts sessions against scheduled days', () => {
  const week = buildWeekStrip({
    todayStr: '2026-10-02',
    scheduledDays: MWF,
    hasSession: sessionsOn(['2026-09-28', '2026-09-30']),
  });
  assert.deepEqual(weekProgress(week, MWF), { done: 2, target: 3 });
});

test('the supporting message reflects real state rather than praise', () => {
  assert.match(
    streakMessage({ current: 0, done: 0, target: 3, todayStatus: 'today', missedThisWeek: 0 }),
    /start a streak/i,
  );
  assert.match(
    streakMessage({ current: 9, done: 3, target: 3, todayStatus: 'done', missedThisWeek: 0 }),
    /week complete/i,
  );
  assert.match(
    streakMessage({ current: 2, done: 1, target: 3, todayStatus: 'rest', missedThisWeek: 2 }),
    /2 missed/,
  );
});
