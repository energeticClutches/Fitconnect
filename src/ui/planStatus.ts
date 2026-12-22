import type { ColorName, IconName } from '../design';
import type { PlannedSession } from '../data/programs';

export const STATUS: Record<PlannedSession['status'], { word: string; icon: IconName; color: ColorName }> = {
  planned: { word: 'Planned', icon: 'today', color: 'text' },
  done: { word: 'Done', icon: 'check', color: 'success' },
  skipped: { word: 'Skipped', icon: 'skip', color: 'textMuted' },
  missed: { word: 'Missed', icon: 'close', color: 'danger' },
};
