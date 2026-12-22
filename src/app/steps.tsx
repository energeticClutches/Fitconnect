import React, { useCallback, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BarChart, Block, Btn, Figures, Meter, Notice, Row, Screen, Section, Sheet, StepperRow, Txt, space } from '../design';
import { useStore } from '../core/store';
import { todayLocalStr } from '../utils/dateUtils';
import { dateText, grouped } from '../utils/format';
import { useProfile } from '../ui/hooks';
import { mutate, refreshData, useQuery } from '../ui/useQuery';

const HOURS = Array.from({ length: 12 }, (_, i) => `${i * 2}:00 to ${i * 2 + 2}:00`);

export default function Steps() {
  const { unit } = useProfile();
  const today = todayLocalStr();
  const store = useStore.getState;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [goal, setGoal] = useState<number | null>(null);

  const m = useQuery(() => store().getDailyStepMetrics() as { steps: number; distance: number; calories: number; active_minutes: number; daily_step_goal: number }, today);
  const buckets = useQuery(() => store().getTodayStepBuckets(), today);
  const week = useQuery(() => store().getWeeklyStepProgress(), today);
  const streak = useQuery(() => store().getStepStreak(), today);
  const badges = useQuery(() => store().getStepAchievements(), today);

  // The tracker writes from its own process, so the screen looks for new rows while open.
  useFocusEffect(useCallback(() => {
    void store().enableStepTracking().then((ok) => { setAllowed(ok); refreshData(); });
    const id = setInterval(refreshData, 5000);
    return () => clearInterval(id);
  }, [store]));

  const past = week.filter((d) => d.date <= today);
  const km = m.distance / 1000;
  return (
    <Screen back title="Steps">
      {allowed === false ? (
        <Notice icon="steps" title={Platform.OS === 'android' ? 'Steps are not being counted' : 'Step counting needs an Android phone'} body={Platform.OS === 'android' ? 'FitConnect needs the physical activity permission, and a phone with a step sensor.' : 'Everything else in FitConnect works here.'}>
          {Platform.OS === 'android' ? <Btn title="Open phone settings" small onPress={() => void Linking.openSettings()} /> : null}
        </Notice>
      ) : null}
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.xs }}>
          <Txt v="display">{grouped(m.steps)}</Txt>
          <Txt c="textMuted">of {grouped(m.daily_step_goal)} today</Txt>
        </View>
        <Meter value={m.steps / m.daily_step_goal} color={m.steps >= m.daily_step_goal ? 'successFill' : 'primary'} label="Steps today" />
        <Txt v="small" c="textMuted">{m.steps >= m.daily_step_goal ? 'Goal reached.' : `${grouped(m.daily_step_goal - m.steps)} to go.`}{streak ? ` ${streak}-day step streak.` : ''}</Txt>
      </View>
      <Section note="Distance and energy are estimates from your height and weight.">
        <Figures items={[
          { label: 'distance', value: (unit === 'lbs' ? km * 0.621371 : km).toFixed(1), unit: unit === 'lbs' ? 'mi' : 'km' },
          { label: 'energy', value: grouped(m.calories), unit: 'kcal' },
          { label: 'active', value: grouped(m.active_minutes), unit: 'min' },
        ]} />
      </Section>
      {buckets.some((b) => b > 0) ? <Section title="Today by time"><Block><BarChart name="Steps today by time of day" unit="steps" format={grouped} data={buckets.map((value, i) => ({ label: HOURS[i], value }))} height={100} /></Block></Section> : null}
      <Section title="This week"><Block><BarChart name="Steps this week" unit="steps" format={grouped} goal={m.daily_step_goal} goalLabel="dashed line is your goal" data={past.map((d) => ({ label: dateText(d.date), value: d.steps }))} /></Block></Section>
      <Section>
        <Row icon="target" title="Daily goal" value={grouped(m.daily_step_goal)} unit="steps" onPress={() => setGoal(m.daily_step_goal)} />
      </Section>
      <Section title="Best days">
        {badges.map((b) => <Row key={b.id} title={`${grouped(b.threshold)} steps in a day`} icon={b.unlockedAt ? 'check' : 'target'} detail={b.unlockedAt ? dateText(b.unlockedAt) : 'Not reached yet'} />)}
      </Section>
      <Sheet visible={goal !== null} onClose={() => setGoal(null)} title="Daily step goal" footer={<Btn title="Save goal" onPress={() => { mutate(() => store().updateStepGoal(goal!)); setGoal(null); }} />}>
        <Section><StepperRow label="Steps" value={goal ?? 10000} display={grouped(goal ?? 10000)} min={1000} max={40000} step={500} onChange={setGoal} /></Section>
      </Sheet>
    </Screen>
  );
}
