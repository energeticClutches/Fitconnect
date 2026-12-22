import { CURRENT_SCHEMA_VERSION } from '../database/database';
import { useStore } from '../core/store';
import { describeBackup, parseBackup } from '../core/backupFormat';
import { restoreBackup } from '../data/backup';
import { pickJson, writePhoto } from '../data/files';
import { syncReminders } from '../data/reminders';
import { confirm, errorText, toast } from '../design';
import { dateText, plural } from '../utils/format';
import { refreshData } from './useQuery';

/** Pick, check, confirm, replace. Nothing is touched until the file has been fully validated. */
export const restoreFromFile = async (replacing: boolean): Promise<void> => {
  try {
    const text = await pickJson();
    if (text === null) return;
    const backup = parseBackup(text, CURRENT_SCHEMA_VERSION);
    const info = describeBackup(backup);
    const yes = await confirm({
      title: info.name ? `Restore ${info.name}’s data?` : 'Restore this backup?',
      body: `Saved ${dateText(info.exportedAt, { weekday: false })} with ${plural(info.workouts, 'workout')} and ${plural(info.sets, 'set')}.${replacing ? ' It replaces everything currently in the app.' : ''}`,
      confirm: 'Restore',
      danger: replacing,
    });
    if (!yes) return;

    const store = useStore.getState();
    if (store.activeSession) store.cancelWorkout();
    restoreBackup(backup);
    store.bootstrap();
    // The old photo path belongs to the phone the backup was made on.
    const { user } = useStore.getState();
    if (user) useStore.getState().updateProfile({ avatarUri: backup.photo ? writePhoto(backup.photo) : null });
    refreshData();
    void syncReminders();
    toast(`Restored ${plural(info.workouts, 'workout')}.`);
  } catch (e) {
    toast(errorText(e, 'That file could not be restored. Nothing was changed.'));
  }
};
