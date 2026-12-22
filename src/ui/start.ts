import { useRouter } from 'expo-router';
import { useStore } from '../core/store';
import { confirm } from '../design';

/** Starts a workout unless one is already open, in which case it offers that one instead. */
export function useStartWorkout() {
  const router = useRouter();
  return async (begin: () => void) => {
    const { activeSession } = useStore.getState();
    if (activeSession) {
      const resume = await confirm({
        title: 'A workout is already open',
        body: `${activeSession.name} is still running. Finish or discard it before starting another.`,
        confirm: 'Go to that workout',
        cancel: 'Not now',
      });
      if (resume) router.push('/workout');
      return;
    }
    begin();
    router.push('/workout');
  };
}
