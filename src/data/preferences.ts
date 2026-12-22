import { getDatabase } from '../database/database';
import { defaultSteps } from '../core/progression';
import type { Sex } from '../core/nutrition';

/** Settings that are not part of the original User row. One JSON value per key. */
export interface Preferences {
  appearance: 'system' | 'light' | 'dark';
  /** Load steps in the user's unit; null follows the plan's defaults for that unit. */
  upperStep: number | null;
  lowerStep: number | null;
  workoutReminder: boolean;
  /** Minutes after local midnight. */
  workoutReminderAt: number;
  streakReminder: boolean;
  sex: Sex;
  /** Manual daily targets; null uses the calculated ones. */
  kcalTarget: number | null;
  proteinTarget: number | null;
}

export const DEFAULT_PREFERENCES: Preferences = {
  appearance: 'system',
  upperStep: null,
  lowerStep: null,
  workoutReminder: false,
  workoutReminderAt: 18 * 60,
  streakReminder: false,
  sex: null,
  kcalTarget: null,
  proteinTarget: null,
};

export const readPreferences = (): Preferences => {
  const prefs: Record<string, unknown> = { ...DEFAULT_PREFERENCES };
  for (const { key, value } of getDatabase().getAllSync<{ key: string; value: string }>('SELECT key, value FROM UserPreference;')) {
    if (!(key in prefs)) continue;
    try {
      prefs[key] = JSON.parse(value);
    } catch {
      // An unreadable value falls back to its default.
    }
  }
  return prefs as unknown as Preferences;
};

export const writePreferences = (changes: Partial<Preferences>) => {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const [key, value] of Object.entries(changes)) {
      db.runSync(
        'INSERT INTO UserPreference (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
        [key, JSON.stringify(value)],
      );
    }
  });
};

export const progressionSettings = (unit: string, prefs: Preferences) => {
  const base = defaultSteps(unit);
  return { unit, upperStep: prefs.upperStep ?? base.upperStep, lowerStep: prefs.lowerStep ?? base.lowerStep };
};
