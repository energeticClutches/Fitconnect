import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * A local notification when the rest period ends.
 *
 * The rest timer only ever existed as an interval inside the session screen, so
 * the moment the user locked their phone between sets -- which is what everyone
 * does -- nothing told them to come back. The haptic fired into a sleeping
 * device and the timer's only remaining effect was a progress bar nobody was
 * looking at. Every comparable app posts a notification here; without one the
 * timer is decorative.
 *
 * Local notifications need no push credentials and work in Expo Go, so this
 * carries no build or account requirements.
 */

const CHANNEL_ID = 'rest-timer';

/** Set once, at app start, before any notification can arrive. */
export const configureRestNotifications = async (): Promise<void> => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // The rest timer is time-critical and the user is looking away from the
      // phone, so it alerts rather than filing itself silently.
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: false,
    }),
  });

  if (Platform.OS === 'android') {
    // Android needs the channel to exist before the permission prompt will
    // appear, and MAX importance is what allows a heads-up alert.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rest timer',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
};

/**
 * Asks for permission, returning whether it was granted.
 *
 * Called when a rest period first starts rather than at launch: a permission
 * prompt makes sense once the user has something to be notified about, and a
 * cold prompt on first open is the reliable way to get denied.
 */
export const ensureNotificationPermission = async (): Promise<boolean> => {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    if (!existing.canAskAgain) return false;

    const requested = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    return requested.granted;
  } catch {
    return false;
  }
};

/**
 * Schedules the end-of-rest alert, returning its id so it can be cancelled.
 *
 * Returns null when permission is refused or scheduling fails; rest still works,
 * it simply stays silent, so a refusal must never break the workout.
 */
export const scheduleRestEnd = async (seconds: number): Promise<string | null> => {
  if (!(seconds > 0)) return null;

  try {
    if (!(await ensureNotificationPermission())) return null;

    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rest over',
        body: 'Next set is ready.',
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
  } catch {
    return null;
  }
};

/**
 * Cancels a pending alert.
 *
 * Needed whenever rest ends early -- Skip, unticking the set, finishing the
 * workout or leaving the screen -- otherwise the phone buzzes about a rest
 * period that ended minutes ago.
 */
export const cancelRestEnd = async (id: string | null): Promise<void> => {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // A notification that cannot be cancelled is not worth failing a set over.
  }
};
