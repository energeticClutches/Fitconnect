import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelRestEnd, scheduleRestEnd } from '../core/restNotifications';
import { haptic } from '../design';

export interface Rest {
  /** Epoch ms the rest ends, or null when not resting. */
  deadline: number | null;
  total: number;
  left: number;
  start: (seconds: number) => void;
  extend: (seconds: number) => void;
  stop: () => void;
}

/**
 * The rest timer. Driven by a deadline, not a countdown: timers are throttled when the
 * phone is locked, and a counted-down rest would silently overrun. The alert is
 * scheduled with the system so it arrives with the app closed.
 */
export function useRest(): Rest {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [total, setTotal] = useState(60);
  const [left, setLeft] = useState(0);
  // Which alert is current. A slow permission prompt can resolve after the rest it belonged to.
  const alert = useRef<{ run: number; id: string | null }>({ run: 0, id: null });

  const silence = useCallback(() => {
    const { id } = alert.current;
    alert.current = { run: alert.current.run + 1, id: null };
    void cancelRestEnd(id);
  }, []);

  const schedule = useCallback((seconds: number) => {
    silence();
    const run = alert.current.run;
    void scheduleRestEnd(seconds).then((id) => {
      if (alert.current.run === run) alert.current.id = id;
      else void cancelRestEnd(id);
    });
  }, [silence]);

  const start = useCallback((seconds: number) => {
    setTotal(seconds);
    setLeft(seconds);
    setDeadline(Date.now() + seconds * 1000);
    schedule(seconds);
  }, [schedule]);

  const stop = useCallback(() => {
    silence();
    setDeadline(null);
    setLeft(0);
  }, [silence]);

  const extend = useCallback((seconds: number) => {
    if (deadline === null) return;
    const next = Math.max(Date.now() + 1000, deadline + seconds * 1000);
    setDeadline(next);
    setTotal((t) => Math.max(1, t + seconds));
    schedule(Math.ceil((next - Date.now()) / 1000));
  }, [deadline, schedule]);

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining > 0) return;
      // The system alert has already fired, so there is nothing left to cancel.
      alert.current = { run: alert.current.run + 1, id: null };
      setDeadline(null);
      haptic('success');
    };
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [deadline]);

  // Leaving with rest running must not leave an alert behind for a workout that is over.
  useEffect(() => silence, [silence]);

  return { deadline, total, left, start, extend, stop };
}
