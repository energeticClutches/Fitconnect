import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { cancelRestEnd, scheduleRestEnd } from '../core/restNotifications';
import { useStore } from '../core/store';
import { haptic } from '../design';

interface RestState {
  /** Epoch ms the rest ends, or null when not resting. */
  deadline: number | null;
  total: number;
}

/**
 * The rest belongs to the workout, not to the screen showing it: minimising the workout
 * to look something up keeps both the countdown and the alert.
 */
const useRestState = create<RestState>(() => ({ deadline: null, total: 60 }));

// Which alert is current. A slow permission prompt can resolve after the rest it belonged to.
let run = 0;
let alertId: string | null = null;

const silence = () => {
  run++;
  void cancelRestEnd(alertId);
  alertId = null;
};

const schedule = (seconds: number) => {
  silence();
  const mine = run;
  void scheduleRestEnd(seconds).then((id) => {
    if (run === mine) alertId = id;
    else void cancelRestEnd(id);
  });
};

const start = (seconds: number) => {
  useRestState.setState({ deadline: Date.now() + seconds * 1000, total: seconds });
  schedule(seconds);
};

const stop = () => {
  silence();
  useRestState.setState({ deadline: null });
};

const extend = (seconds: number) => {
  const { deadline, total } = useRestState.getState();
  if (deadline === null) return;
  const next = Math.max(Date.now() + 1000, deadline + seconds * 1000);
  useRestState.setState({ deadline: next, total: Math.max(1, total + seconds) });
  schedule(Math.ceil((next - Date.now()) / 1000));
};

// However the workout ends, its alert must not outlive it.
useStore.subscribe((s) => {
  if (!s.activeSession && useRestState.getState().deadline !== null) stop();
});

const secondsTo = (deadline: number, now: number) => Math.max(0, Math.ceil((deadline - now) / 1000));

/**
 * The rest timer. Driven by a deadline, not a countdown: timers are throttled when the
 * phone is locked, and a counted-down rest would silently overrun. The alert is
 * scheduled with the system so it arrives with the app closed.
 */
export function useRest() {
  const { deadline, total } = useRestState();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (secondsTo(deadline, at) > 0) return;
      // The system alert has already fired, so there is nothing left to cancel.
      run++;
      alertId = null;
      useRestState.setState({ deadline: null });
      haptic('success');
    };
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [deadline]);

  return { deadline, total, left: deadline === null ? 0 : Math.min(total, secondsTo(deadline, now)), start, extend, stop };
}
