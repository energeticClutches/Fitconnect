/**
 * Regression tests for height unit conversion.
 *
 * Found by running the app: the stats modal opens on ft/in but only seeded the
 * centimetre field, so a returning user saw empty height boxes. Saving from that
 * state parsed both imperial inputs as 0 and wrote a height of 0, wiping a stored
 * measurement that also feeds stride length in the native step calculation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { cmToFeetInches, feetInchesToCm } from '../src/core/heightConversion.ts';

test('a stored height converts to sensible feet and inches', () => {
  assert.deepEqual(cmToFeetInches(180), { feet: 5, inches: 11 });
  assert.deepEqual(cmToFeetInches(152.4), { feet: 5, inches: 0 });
  assert.deepEqual(cmToFeetInches(213.36), { feet: 7, inches: 0 });
});

test('rounding carries instead of reporting twelve inches', () => {
  // 182.8cm is 71.97in. Rounding the remainder independently gives 5ft 12in.
  const r = cmToFeetInches(182.8);
  assert.ok(r.inches < 12, `inches must never reach 12, got ${r.inches}`);
  assert.deepEqual(r, { feet: 6, inches: 0 });
});

test('no stored height yields empty-equivalent zeroes', () => {
  assert.deepEqual(cmToFeetInches(0), { feet: 0, inches: 0 });
  assert.deepEqual(cmToFeetInches(-10), { feet: 0, inches: 0 });
  assert.deepEqual(cmToFeetInches(NaN), { feet: 0, inches: 0 });
});

test('imperial input converts back to centimetres', () => {
  assert.equal(Math.round(feetInchesToCm(5, 11)), 180);
  assert.equal(Math.round(feetInchesToCm(6, 0)), 183);
});

test('a round trip stays within one inch', () => {
  for (const cm of [150, 160, 170, 175, 180, 185, 190, 200]) {
    const { feet, inches } = cmToFeetInches(cm);
    const back = feetInchesToCm(feet, inches);
    assert.ok(
      Math.abs(back - cm) <= 2.54,
      `round trip drifted for ${cm}cm: got ${back}`,
    );
  }
});

test('inches never reach twelve across a realistic height range', () => {
  for (let cm = 120; cm <= 220; cm += 0.1) {
    const { inches } = cmToFeetInches(cm);
    assert.ok(inches >= 0 && inches < 12, `bad inches ${inches} at ${cm}cm`);
  }
});
