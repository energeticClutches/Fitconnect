import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar } from '../../ui/bits';
import { Btn, Figures, Row, Screen, Section, Txt, space } from '../../design';
import { useStore } from '../../core/store';
import { cmToFeetInches } from '../../core/heightConversion';
import { workoutDays } from '../../data/analytics';
import { startedOn } from '../../data/profile';
import { DAYS_SHORT, dateText, unitLabel, weightText } from '../../utils/format';
import { sortWeekdays } from '../../core/programPlan';
import { useProfile } from '../../ui/hooks';
import { useQuery } from '../../ui/useQuery';

export default function Profile() {
  const router = useRouter();
  const { user, unit } = useProfile();
  const stats = useStore((s) => s.latestStats)!;
  const stale = useStore((s) => s.needsStatsUpdate);
  const workouts = useQuery(() => workoutDays(user.id).length);
  const records = useQuery(() => useStore.getState().getPersonalRecords().length);
  const streak = useQuery(() => useStore.getState().getStreakData(user.scheduledWorkoutDays), `${user.scheduledWorkoutDays}`);
  const since = useQuery(() => startedOn(user.id));
  const ft = cmToFeetInches(stats.height);

  return (
    <Screen title="Profile">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar uri={user.avatarUri} name={user.username} size={76} />
        <View style={{ flex: 1 }}>
          <Txt v="title" numberOfLines={2}>{user.username}</Txt>
          <Txt v="small" c="textMuted">{stats.experience}{since ? `, training here since ${dateText(since, { weekday: false })}` : ''}</Txt>
        </View>
        <Btn title="Edit" small kind="plain" label="Edit profile" onPress={() => router.push('/settings/profile')} />
      </View>

      <Section>
        <Figures items={[{ label: 'workouts', value: String(workouts) }, { label: 'records', value: String(records) }, { label: 'day streak', value: String(streak?.current ?? 0) }]} />
      </Section>

      <Section title="About you">
        <Row icon="scale" title="Bodyweight" detail={stale ? 'Last updated over a month ago' : `Updated ${dateText(stats.loggedAt, { weekday: false })}`} detailColor={stale ? 'warning' : 'textMuted'} value={weightText(stats.weight, unit)} unit={unitLabel(unit)} onPress={() => router.push('/bodyweight')} />
        <Row icon="bodyweight" title="Height and age" detail={`${unit === 'lbs' ? `${ft.feet} ft ${ft.inches} in` : `${Math.round(stats.height)} cm`}, ${stats.age} years`} onPress={() => router.push('/settings/profile')} />
        <Row icon="target" title="Goal" detail={user.goal ?? 'Not set'} onPress={() => router.push('/settings/profile')} />
        <Row icon="today" title="Training days" detail={sortWeekdays(user.scheduledWorkoutDays).map((d) => DAYS_SHORT[d]).join(', ')} onPress={() => router.push('/settings')} />
      </Section>

      <Section title="Your training">
        <Row icon="history" title="Workout history" onPress={() => router.push('/history')} />
        <Row icon="record" title="Records" onPress={() => router.push('/records')} />
        <Row icon="target" title="Challenges and milestones" onPress={() => router.push('/challenges')} />
        <Row icon="steps" title="Steps" onPress={() => router.push('/steps')} />
      </Section>

      <Section title="App">
        <Row icon="settings" title="Settings" detail="Units, rest, reminders, appearance, app lock" onPress={() => router.push('/settings')} />
        <Row icon="export" title="Your data" detail="Back up, restore, export" onPress={() => router.push('/settings/data')} />
      </Section>
    </Screen>
  );
}
