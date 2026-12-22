import { useStore } from '../core/store';
import { progressionSettings } from '../data/preferences';

// Erasing everything clears the profile a moment before the navigator removes the screens
// that show it. They keep the last one for that final frame.
const last = { user: useStore.getState().user, stats: useStore.getState().latestStats };
useStore.subscribe((s) => {
  last.user = s.user ?? last.user;
  last.stats = s.latestStats ?? last.stats;
});

/** The signed-in profile with its unit and load steps. Screens behind the guard always have one. */
export function useProfile() {
  const user = useStore((s) => s.user ?? last.user)!;
  const stats = useStore((s) => s.latestStats ?? last.stats)!;
  const preferences = useStore((s) => s.preferences);
  const unit = user?.weightUnit ?? 'kgs';
  return { user, stats, unit, preferences, settings: progressionSettings(unit, preferences) };
}
