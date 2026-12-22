/**
 * The write-behind scheduler for the in-progress workout.
 *
 * These tests exist because debouncing this particular write trades latency for
 * a window in which an edit lives only in memory. The point of the tests is the
 * guarantee that the window always closes: by quiet period, by the maxWait
 * bound, or by an explicit flush.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersistScheduler } from '../src/core/persistScheduler.ts';

/** A controllable clock and timer queue, so no test has to sleep. */
const harness = () => {
  let clock = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const writes: string[] = [];

  const scheduler = createPersistScheduler<string>({
    write: (v) => { writes.push(v); },
    delayMs: 400,
    maxWaitMs: 1500,
    now: () => clock,
    setTimeout: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { at: clock + ms, fn });
      return id;
    },
    clearTimeout: (id) => { timers.delete(id as number); },
  });

  /** Advances time, firing any timer that comes due. */
  const advance = (ms: number) => {
    const target = clock + ms;
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, t] = due;
      timers.delete(id);
      clock = t.at;
      t.fn();
    }
    clock = target;
  };

  return { scheduler, writes, advance };
};

test('a single change is written after the quiet period', () => {
  const { scheduler, writes, advance } = harness();
  scheduler.schedule('a');
  assert.deepEqual(writes, [], 'must not write immediately');
  advance(399);
  assert.deepEqual(writes, [], 'must still be waiting');
  advance(1);
  assert.deepEqual(writes, ['a']);
});

test('a burst of keystrokes collapses into one write of the latest value', () => {
  const { scheduler, writes, advance } = harness();
  for (const v of ['1', '12', '12.', '12.5']) {
    scheduler.schedule(v);
    advance(50);
  }
  assert.deepEqual(writes, [], 'nothing written while the user is still typing');
  advance(400);
  assert.deepEqual(writes, ['12.5'], 'one write, carrying the final value');
});

test('continuous typing cannot defer the write past maxWait', () => {
  const { scheduler, writes, advance } = harness();
  // A change every 100ms for ever: the quiet period never elapses on its own.
  for (let i = 0; i < 40; i++) {
    scheduler.schedule(`v${i}`);
    advance(100);
  }
  assert.ok(writes.length > 0, 'maxWait must force writes during sustained typing');
  // 4s of continuous typing against a 1.5s bound: at least two writes.
  assert.ok(writes.length >= 2, `expected repeated writes, got ${writes.length}`);
});

test('flush writes the pending value at once', () => {
  const { scheduler, writes } = harness();
  scheduler.schedule('a');
  scheduler.flush();
  assert.deepEqual(writes, ['a']);
  assert.equal(scheduler.hasPending(), false);
});

test('flush with nothing pending is a no-op', () => {
  const { scheduler, writes } = harness();
  scheduler.flush();
  scheduler.flush();
  assert.deepEqual(writes, []);
});

test('a flushed value is not written again by the timer', () => {
  const { scheduler, writes, advance } = harness();
  scheduler.schedule('a');
  scheduler.flush();
  advance(2000);
  assert.deepEqual(writes, ['a'], 'the pending timer must not double-write');
});

test('cancel discards the pending value without writing', () => {
  const { scheduler, writes, advance } = harness();
  scheduler.schedule('a');
  scheduler.cancel();
  advance(2000);
  assert.deepEqual(writes, [], 'a discarded session must not be persisted');
  assert.equal(scheduler.hasPending(), false);
});

test('scheduling again after a write starts a fresh quiet period', () => {
  const { scheduler, writes, advance } = harness();
  scheduler.schedule('a');
  advance(400);
  scheduler.schedule('b');
  advance(399);
  assert.deepEqual(writes, ['a'], 'the second value is still settling');
  advance(1);
  assert.deepEqual(writes, ['a', 'b']);
});

test('a failing write never propagates to the caller', () => {
  let calls = 0;
  const scheduler = createPersistScheduler<string>({
    write: () => { calls++; throw new Error('disk full'); },
    delayMs: 0,
    maxWaitMs: 0,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    now: () => 0,
  });
  assert.doesNotThrow(() => scheduler.schedule('a'));
  assert.equal(calls, 1, 'the write was attempted');
});

test('hasPending reports the deferred state', () => {
  const { scheduler, advance } = harness();
  assert.equal(scheduler.hasPending(), false);
  scheduler.schedule('a');
  assert.equal(scheduler.hasPending(), true);
  advance(400);
  assert.equal(scheduler.hasPending(), false);
});
