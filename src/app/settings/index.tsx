import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Block, Btn, DayPicker, Row, Screen, Section, Segmented, Sheet, StepperRow, SwitchRow, Txt, confirm, toast } from '../../design';
import { useStore } from '../../core/store';
import type { Preferences } from '../../data/preferences';
import { ensureNotificationPermission } from '../../core/restNotifications';
import { defaultSteps } from '../../core/progression';
import { sortWeekdays } from '../../core/programPlan';
import StepTracker from '../../../modules/fitconnect-step-tracker';
import { activeProgram } from '../../data/programs';
import { syncReminders } from '../../data/reminders';
import { DAYS_SHORT, clock, timeOfDay, unitLabel } from '../../utils/format';
import { authenticate, canLock } from '../../ui/AppLock';
import { useProfile } from '../../ui/hooks';
import { mutate, useQuery } from '../../ui/useQuery';

export default function Settings() {
  const router = useRouter();
  const store = useStore.getState;
  const { user, unit, preferences: p, settings } = useProfile();
  const program = useQuery(() => activeProgram(user.id));
  const [exact, setExact] = useState(() => StepTracker.canUseExactAlarms());
  useEffect(() => {
    // The answer changes on a system page, so ask again on the way back.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setExact(StepTracker.canUseExactAlarms()); });
    return () => sub.remove();
  }, []);
  const [days, setDays] = useState<number[] | null>(null);
  const set = (c: Partial<Preferences>) => mutate(() => store().updatePreferences(c));
  const defaults = defaultSteps(unit);

  const remind = async (c: Partial<Preferences>) => {
    const on = Object.values(c).some(Boolean);
    if (on && !(await ensureNotificationPermission())) {
      if (await confirm({ title: 'Notifications are turned off', body: 'Allow notifications for FitConnect in your phone’s settings to get reminders.', confirm: 'Open settings', cancel: 'Not now' })) void Linking.openSettings();
      return;
    }
    set(c);
    void syncReminders();
  };

  const lock = async (on: boolean) => {
    if (on && !(await canLock())) return toast('Set up a fingerprint, face or PIN in your phone’s settings first.');
    if (!(await authenticate(on ? 'Turn on app lock' : 'Turn off app lock'))) return;
    mutate(() => store().updateUserSettings(unit, on));
  };

  const erase = async () => {
    if (!(await confirm({ title: 'Delete everything?', body: 'Your profile, workouts, records, plans, meals and steps will be erased from this phone. Without a backup they cannot be recovered.', confirm: 'Delete everything', danger: true }))) return;
    if (!(await confirm({ title: 'Are you sure?', body: 'This is the last step. There is no undo.', confirm: 'Yes, delete it all', cancel: 'Keep my data', danger: true }))) return;
    store().logoutUser();
    void syncReminders();
  };

  const needed = program?.weekdays.length;
  return (
    <Screen back title="Settings">
      <Section title="Training and food">
        <Row icon="today" title="Training days" detail={sortWeekdays(user.scheduledWorkoutDays).map((d) => DAYS_SHORT[d]).join(', ')} onPress={() => setDays(user.scheduledWorkoutDays)} />
        <StepperRow label="Rest between sets" detail="Used when an exercise has no rest time of its own" value={user.restTimerSeconds} display={clock(user.restTimerSeconds)} min={15} max={300} step={15} onChange={(v) => mutate(() => store().updateRestTimer(v))} />
        {exact ? null : <Row icon="timer" title="Allow on-time rest alerts" detail="Your phone may delay them while its screen is off" onPress={() => StepTracker.openExactAlarmSettings()} />}
        <Row icon="fuel" title="Nutrition targets" onPress={() => router.push('/settings/nutrition')} />
        <Block><Txt v="bodyStrong">Units</Txt><Segmented label="Units" value={unit} onChange={(u) => mutate(() => store().updateUserSettings(u, user.biometricEnabled))} options={[{ value: 'kgs', label: 'Kilograms' }, { value: 'lbs', label: 'Pounds' }]} /></Block>
      </Section>

      <Section title="Weight increases" note={`How much a lift goes up once you have earned it. Usual steps are ${defaults.upperStep} and ${defaults.lowerStep} ${unitLabel(unit)}. Lower them if your gym has smaller plates.`}>
        <StepperRow label="Upper body" detail={unitLabel(unit)} value={settings.upperStep} min={unit === 'lbs' ? 1 : 0.5} max={unit === 'lbs' ? 20 : 10} step={unit === 'lbs' ? 1 : 0.5} onChange={(upperStep) => set({ upperStep })} />
        <StepperRow label="Lower body" detail={unitLabel(unit)} value={settings.lowerStep} min={unit === 'lbs' ? 1 : 0.5} max={unit === 'lbs' ? 40 : 20} step={unit === 'lbs' ? 1 : 0.5} onChange={(lowerStep) => set({ lowerStep })} />
      </Section>

      {Platform.OS === 'web' ? null : (
        <Section title="Reminders">
          <SwitchRow label="Training days" detail="A reminder on each day you plan to train" value={p.workoutReminder} onChange={(v) => void remind({ workoutReminder: v })} />
          {p.workoutReminder ? <StepperRow label="Time" value={p.workoutReminderAt} display={timeOfDay(p.workoutReminderAt)} min={300} max={1320} step={30} onChange={(v) => void remind({ workoutReminderAt: v })} /> : null}
          <SwitchRow label="Streak" detail="At 20:00 if today’s workout is still open" value={p.streakReminder} onChange={(v) => void remind({ streakReminder: v })} />
        </Section>
      )}

      <Section title="Appearance" bare>
        <Segmented label="Appearance" value={p.appearance} onChange={(appearance) => set({ appearance })} options={[{ value: 'system', label: 'Same as phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </Section>

      <Section title="Privacy" note="FitConnect has no account and sends nothing anywhere. Your data leaves this phone only when you share a file yourself.">
        {Platform.OS === 'web' ? null : <SwitchRow label="App lock" detail="Ask for fingerprint, face or PIN when you open the app" value={user.biometricEnabled} onChange={(v) => void lock(v)} />}
        <Row icon="export" title="Back up, restore, export" onPress={() => router.push('/settings/data')} />
        <Row icon="trash" title="Delete everything" danger onPress={() => void erase()} />
      </Section>
      <Txt v="small" c="textMuted" center>FitConnect {Constants.expoConfig?.version}</Txt>

      <Sheet visible={!!days} onClose={() => setDays(null)} title="Training days" footer={
        <Btn title="Save days" disabled={!days?.length || (!!needed && days.length !== needed)} onPress={() => { mutate(() => store().changeTrainingDays(sortWeekdays(days!))); void syncReminders(); setDays(null); toast(program ? 'Your plan has moved to these days.' : 'Training days saved.'); }} />
      }>
        {days ? <DayPicker value={days} onChange={setDays} /> : null}
        <Txt v="small" c={needed && days?.length !== needed ? 'danger' : 'textMuted'}>{needed ? `Your plan is built for ${needed} days a week, so choose ${needed}. For a different number, build a new plan.` : 'Your streak and calendar count these days. The others are rest.'}</Txt>
      </Sheet>
    </Screen>
  );
}
