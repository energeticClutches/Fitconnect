/**
 * Regression tests for personal-record detection.
 *
 * The defect these cover was found by running the app: repeating a lift at the
 * weight the app itself pre-filled reported a brand new personal record, because
 * the stored value (77.57 kg) and the displayed value (77.6) differ below the
 * precision the user can see or type.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { isNewPersonalRecord } from '../src/core/personalRecord.ts';

test('a genuinely heavier lift is a record', () => {
  assert.equal(isNewPersonalRecord(80, 77.5), true);
});

test('an equal lift is not a record', () => {
  assert.equal(isNewPersonalRecord(77.5, 77.5), false);
});

test('a lighter lift is not a record', () => {
  assert.equal(isNewPersonalRecord(70, 77.5), false);
});

test('the first ever lift is a record', () => {
  assert.equal(isNewPersonalRecord(60, null), true);
  assert.equal(isNewPersonalRecord(60, undefined), true);
});

test('repeating the seeded display value does not manufacture a record', () => {
  // The set row seeds itself with toDisplayWeight(77.57) === 77.6. Logging that
  // unchanged used to register 77.6 > 77.57 as a new PR, and each repeat session
  // ratcheted the stored record upward.
  assert.equal(isNewPersonalRecord(77.6, 77.57), false);
});

test('a sub-display-precision gain is not a record', () => {
  assert.equal(isNewPersonalRecord(100.04, 100.0), false);
  assert.equal(isNewPersonalRecord(100.0, 100.04), false);
});

test('a gain at exactly display precision is a record', () => {
  assert.equal(isNewPersonalRecord(100.1, 100.0), true);
});

test('zero or negative candidates are never records', () => {
  assert.equal(isNewPersonalRecord(0, null), false);
  assert.equal(isNewPersonalRecord(-5, null), false);
  assert.equal(isNewPersonalRecord(0, 50), false);
});

test('comparison happens in the user display unit for lbs', () => {
  // 77.57 kg = 171.01 lbs, 77.6 kg = 171.08 lbs: both render as different tenths
  // in lbs, so the guard must not over-suppress where the user CAN see a gain.
  const prevKg = 77.57;
  const nextKg = 77.6;
  assert.equal(isNewPersonalRecord(nextKg, prevKg, 'lbs'), true);
  // ...while the same pair is correctly suppressed in kgs.
  assert.equal(isNewPersonalRecord(nextKg, prevKg, 'kgs'), false);
});

test('an lbs user repeating their own displayed weight is not a record', () => {
  // 171.1 lbs -> 77.6118... kg stored. Re-entering 171.1 next session must not
  // count, even though float noise may differ in the last bits.
  const stored = 171.1 * 0.453592;
  const reEntered = 171.1 * 0.453592;
  assert.equal(isNewPersonalRecord(reEntered, stored, 'lbs'), false);
});
