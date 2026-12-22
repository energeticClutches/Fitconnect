/**
 * Write-behind scheduling for the in-progress workout.
 *
 * The active session was written to SQLite on every keystroke: each edit
 * serialised every exercise in the session to JSON and ran a full-row upsert,
 * synchronously, on the JS thread. That is the main reason typing a weight felt
 * sticky.
 *
 * Debouncing that write trades latency for a window in which the newest edit
 * exists only in memory, and losing that window would undo the crash-recovery
 * guarantee the persistence exists for. So the window is closed from three
 * independent directions rather than one:
 *
 *   - `delayMs` coalesces a burst of keystrokes into a single write;
 *   - `maxWaitMs` bounds how long *continuous* typing can defer a write, so a
 *     user who never pauses is still persisted regularly;
 *   - `flush()` writes immediately, and is called on every structural change,
 *     when a field loses focus, and when the app leaves the foreground.
 *
 * The clock is injected so the guarantees above are testable rather than
 * asserted.
 */
export interface SchedulerOptions<T> {
  /** Performs the actual write. Must not throw; failures are swallowed. */
  write: (value: T) => void;
  /** Quiet period after the last change before writing. */
  delayMs: number;
  /** Longest a write may be deferred while changes keep arriving. */
  maxWaitMs: number;
  setTimeout?: (fn: () => void, ms: number) => any;
  clearTimeout?: (handle: any) => void;
  now?: () => number;
}

export interface PersistScheduler<T> {
  /** Records a change to be written once the writer settles. */
  schedule: (value: T) => void;
  /** Writes any pending value at once. Safe to call when nothing is pending. */
  flush: () => void;
  /** Drops any pending value without writing, for a session being discarded. */
  cancel: () => void;
  /** Whether a write is currently deferred. Exposed for tests. */
  hasPending: () => boolean;
}

export const createPersistScheduler = <T>({
  write,
  delayMs,
  maxWaitMs,
  setTimeout: setTimer = setTimeout,
  clearTimeout: clearTimer = clearTimeout,
  now = Date.now,
}: SchedulerOptions<T>): PersistScheduler<T> => {
  let pending: { value: T } | null = null;
  let timer: any = null;
  // When the current burst of changes began, for the maxWait bound.
  let firstDeferredAt = 0;

  const clear = () => {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  };

  const writePending = () => {
    clear();
    if (!pending) return;
    const { value } = pending;
    pending = null;
    firstDeferredAt = 0;
    try {
      write(value);
    } catch {
      // A failed write must never break the live workout; the value stays in
      // memory and the next change will try again.
    }
  };

  return {
    schedule: (value: T) => {
      pending = { value };
      if (firstDeferredAt === 0) firstDeferredAt = now();

      // Continuous typing must not defer the write for ever.
      const waited = now() - firstDeferredAt;
      if (waited >= maxWaitMs) {
        writePending();
        return;
      }

      clear();
      timer = setTimer(writePending, Math.min(delayMs, maxWaitMs - waited));
    },

    flush: writePending,

    cancel: () => {
      clear();
      pending = null;
      firstDeferredAt = 0;
    },

    hasPending: () => pending !== null,
  };
};
