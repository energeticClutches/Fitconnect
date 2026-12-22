/**
 * Tests for estimated 1RM and personal-record detection.
 *
 * The behaviour being pinned down: a record is not simply "the heaviest weight
 * ever". Ranking by weight alone made 100kg x 1 permanently better than
 * 95kg x 10 and meant a user working in a higher rep range could never earn a
 * record at all.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateOneRepMax,
  bestEstimatedOneRepMax,
  findSessionPr,
  E1RM_REP_LIMIT,
} from '../src/core/oneRepMax.ts';
import { toDisplayWeight } from '../src/utils/unitConversion.ts';

test('a single rep estimates to exactly the weight lifted', () => {
  assert.equal(estimateOneRepMax(100, 1), 100 * (1 + 1 / 30));
  // Epley is not an identity at one rep; what matters is that it is close.
  assert.ok(Math.abs(estimateOneRepMax(100, 1) - 100) < 4);
});

test('more reps at the same weight always estimates higher', () => {
  let previous = 0;
  for (let reps = 1; reps <= E1RM_REP_LIMIT; reps++) {
    const e = estimateOneRepMax(100, reps);
    assert.ok(e > previous, `reps ${reps} did not beat ${previous}`);
    previous = e;
  }
});

test('ten reps at 95 outranks a single at 100', () => {
  assert.ok(
    estimateOneRepMax(95, 10) > estimateOneRepMax(100, 1),
    'the whole point of tracking e1RM is that this comparison comes out this way',
  );
});

test('the estimate is capped so high-rep sets cannot mint a fantasy max', () => {
  // A 30-rep bodyweight-ish set would otherwise estimate a 2x one-rep max.
  assert.equal(estimateOneRepMax(50, 30), estimateOneRepMax(50, E1RM_REP_LIMIT));
});

test('nonsense input estimates to zero rather than NaN', () => {
  assert.equal(estimateOneRepMax(0, 5), 0);
  assert.equal(estimateOneRepMax(100, 0), 0);
  assert.equal(estimateOneRepMax(NaN, 5), 0);
  assert.equal(estimateOneRepMax(-100, 5), 0);
});

test('the first ever set of an exercise is a record', () => {
  const pr = findSessionPr([{ weight: 40, reps: 8 }], []);
  assert.equal(pr?.kind, 'first');
  assert.equal(pr?.weight, 40);
});

test('repeating a previous best is not a record', () => {
  const history = [{ weight: 100, reps: 5 }];
  assert.equal(findSessionPr([{ weight: 100, reps: 5 }], history), null);
});

test('training as usual does not hand out a record every session', () => {
  const history = [{ weight: 100, reps: 5 }, { weight: 90, reps: 10 }];
  assert.equal(findSessionPr([{ weight: 95, reps: 5 }, { weight: 85, reps: 10 }], history), null);
});

test('beating the weight at a rep count is a record even below the best e1RM', () => {
  // Best e1RM comes from the heavy triple; the 12-rep set is nowhere near it,
  // but it is still the most this user has ever lifted for 12.
  const history = [{ weight: 140, reps: 3 }, { weight: 80, reps: 12 }];
  const pr = findSessionPr([{ weight: 85, reps: 12 }], history);
  assert.equal(pr?.kind, 'rep');
  assert.equal(pr?.weight, 85);
});

test('a new rep range the user has never trained counts as a record', () => {
  const history = [{ weight: 100, reps: 5 }];
  const pr = findSessionPr([{ weight: 60, reps: 15 }], history);
  assert.equal(pr?.kind, 'rep', 'no previous weight at 15 reps, so anything beats it');
});

test('a strength record is found on a set that is not the heaviest of the session', () => {
  const history = [{ weight: 100, reps: 5 }];
  // 118x1 is the heaviest set of the day but estimates to 121.9, below the
  // 122.5 of 105x5. The record must be the set that is genuinely the strongest,
  // not simply the one with the biggest number on the bar.
  const pr = findSessionPr([{ weight: 118, reps: 1 }, { weight: 105, reps: 5 }], history);
  assert.equal(pr?.reps, 5);
  assert.equal(pr?.weight, 105);
});

test('the reported record is the strongest set when several qualify', () => {
  const pr = findSessionPr(
    [{ weight: 60, reps: 8 }, { weight: 100, reps: 5 }],
    [{ weight: 50, reps: 8 }],
  );
  assert.equal(pr?.weight, 100, 'the headline PR should be the more impressive set');
});

test('empty and zeroed sets produce no record', () => {
  assert.equal(findSessionPr([], []), null);
  assert.equal(findSessionPr([{ weight: 0, reps: 10 }], []), null);
  assert.equal(findSessionPr([{ weight: 100, reps: 0 }], []), null);
});

test('best previous estimate reads across the whole history', () => {
  const history = [{ weight: 100, reps: 1 }, { weight: 90, reps: 8 }, { weight: 60, reps: 5 }];
  assert.equal(bestEstimatedOneRepMax(history), estimateOneRepMax(90, 8));
  assert.equal(bestEstimatedOneRepMax([]), 0);
});

// --- Display-precision regressions -------------------------------------------
//
// Ported from the retired personalRecord.ts, whose single-weight comparison this
// module now subsumes. The defect was found by running the app: repeating a lift
// at the weight the app itself pre-filled reported a brand new record, because
// the stored value (77.57 kg) and the displayed value (77.6) differ below the
// precision the user can see or type.


const inKgs = { quantize: (kg: number) => toDisplayWeight(kg, 'kgs') };
const inLbs = { quantize: (kg: number) => toDisplayWeight(kg, 'lbs') };

test('repeating the seeded display value does not manufacture a record', () => {
  // The set row seeds itself with toDisplayWeight(77.57) === 77.6. Logging that
  // unchanged used to register 77.6 > 77.57 as a new PR, and each repeat session
  // ratcheted the stored record upward.
  const history = [{ weight: 77.57, reps: 5 }];
  assert.equal(findSessionPr([{ weight: 77.6, reps: 5 }], history, inKgs), null);
});

test('a sub-display-precision gain is not a record', () => {
  const history = [{ weight: 100.0, reps: 5 }];
  assert.equal(findSessionPr([{ weight: 100.04, reps: 5 }], history, inKgs), null);
});

test('a gain at exactly display precision is a record', () => {
  const history = [{ weight: 100.0, reps: 5 }];
  assert.equal(findSessionPr([{ weight: 100.1, reps: 5 }], history, inKgs)?.kind, 'e1rm');
});

test('the guard does not over-suppress where an lbs user can see the gain', () => {
  // 77.57 kg = 171.0 lbs, 77.6 kg = 171.1 lbs: different tenths in lbs, so this
  // pair is a record for an lbs user while being suppressed for a kgs user.
  const history = [{ weight: 77.57, reps: 5 }];
  assert.ok(findSessionPr([{ weight: 77.6, reps: 5 }], history, inLbs));
  assert.equal(findSessionPr([{ weight: 77.6, reps: 5 }], history, inKgs), null);
});

test('an lbs user re-entering their own displayed weight is not a record', () => {
  // 171.1 lbs -> 77.6118... kg stored. Re-entering 171.1 next session must not
  // count, even though float noise may differ in the last bits.
  const stored = 171.1 * 0.453592;
  const reEntered = 171.1 * 0.453592;
  assert.equal(findSessionPr([{ weight: reEntered, reps: 5 }], [{ weight: stored, reps: 5 }], inLbs), null);
});

test('a weight that rounds away to zero cannot be a record', () => {
  assert.equal(findSessionPr([{ weight: 0, reps: 10 }], [], inKgs), null);
  assert.equal(findSessionPr([{ weight: -5, reps: 10 }], [], inKgs), null);
});
