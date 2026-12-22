import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useStore } from '../core/store';
import { planReminders, REMINDER_PREFIX } from '../core/reminderPlan';
import { scheduleOf } from '../core/streak';
import { activeProgram, plannedSessions } from './programs';
import { readScheduleExceptions } from './profile';
import { addDaysToDateStr, todayLocalStr } from '../utils/dateUtils';

const CHANNEL = 'reminders';

/**
 * Rebuilds the scheduled reminders from the current plan. Called on launch, after a
 * workout and after any change to the schedule, so a finished day is never nagged about.
 */
export const syncReminders = async (): Promise<void> => {
  if (Platform.OS === 'web') return;
  try {
    const { user, preferences, getStreakData } = useStore.getState();
    const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(REMINDER_PREFIX));
    await Promise.all(existing.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!user || (!preferences.workoutReminder && !preferences.streakReminder)) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Training reminders', importance: Notifications.AndroidImportance.DEFAULT });
    }

    const today = todayLocalStr();
    const program = activeProgram(user.id);
    const sessions = program ? plannedSessions(program.id, today, addDaysToDateStr(today, 14)).filter((p) => p.status === 'planned') : [];
    const streak = getStreakData();
    const reminders = planReminders({
      now: new Date(),
      today,
      isScheduled: scheduleOf(user.scheduledWorkoutDays, readScheduleExceptions()),
      sessionOn: (date) => sessions.find((p) => p.date === date)?.name ?? null,
      trainedToday: streak?.week.find((d) => d.date === today)?.status === 'done',
      streak: streak?.current ?? 0,
      workout: { on: preferences.workoutReminder, at: preferences.workoutReminderAt },
      streakOn: preferences.streakReminder,
    });
    for (const r of reminders) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  } catch {
    // Reminders are a convenience. Failing to set one must not interrupt training.
  }
};
