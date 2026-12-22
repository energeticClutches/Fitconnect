import { useStore } from '../core/store';
import { progressionSettings } from '../data/preferences';

/** The signed-in profile with its unit and load steps. Screens behind the guard always have one. */
export function useProfile() {
  const user = useStore((s) => s.user)!;
  const preferences = useStore((s) => s.preferences);
  const unit = user?.weightUnit ?? 'kgs';
  return { user, unit, preferences, settings: progressionSettings(unit, preferences) };
}
