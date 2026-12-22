import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Screen, confirm, toast } from '../../design';
import { useStore } from '../../core/store';
import { PROGRAMMES, defaultWeekdays } from '../../core/programPlan';
import type { PlanInput } from '../../core/programPlan';
import type { ExperienceLevel } from '../../core/WorkoutBuilderEngine';
import { activeProgram } from '../../data/programs';
import { syncReminders } from '../../data/reminders';
import { DaysChoice, EquipmentChoice, GoalChoice, LevelChoice, PlanPreview, validDays } from '../../ui/plan';
import { useProfile } from '../../ui/hooks';
import { mutate, useQuery } from '../../ui/useQuery';

export default function NewPlan() {
  const router = useRouter();
  const params = useLocalSearchParams<{ preset?: string }>();
  const preset = PROGRAMMES.find((p) => p.id === params.preset);
  const { user } = useProfile();
  const stats = useStore((s) => s.latestStats);
  const current = useQuery(() => activeProgram(user.id));
  const [preview, setPreview] = useState(false);
  const [input, setInput] = useState<PlanInput>(() => ({
    goal: preset?.goal ?? user.goal ?? 'Muscle Gain',
    equipment: user.equipment ?? 'Full Gym',
    experience: preset?.level ?? (stats?.experience as ExperienceLevel) ?? 'Beginner',
    weekdays: preset && user.scheduledWorkoutDays.length !== preset.days ? defaultWeekdays(preset.days) : user.scheduledWorkoutDays,
  }));
  const change = (c: Partial<PlanInput>) => setInput((i) => ({ ...i, ...c }));
  const presetDays = !preset || input.weekdays.length === preset.days;

  const start = async () => {
    if (current && !(await confirm({ title: `Replace ${current.name}?`, body: 'Its remaining sessions leave your calendar. Finished workouts, records and progress all stay.', confirm: 'Start the new plan' }))) return;
    mutate(() => useStore.getState().adoptPlan(input, preset?.name));
    void syncReminders();
    toast('Your plan is ready.');
    router.dismissTo('/today');
  };

  if (preview) {
    return (
      <Screen back onBack={() => setPreview(false)} title="Your first four weeks" footer={<Btn title="Start this plan" onPress={() => void start()} />}>
        <PlanPreview input={input} />
      </Screen>
    );
  }
  return (
    <Screen back title={preset?.name ?? 'Build a plan'} over={preset?.summary}
      footer={<Btn title={presetDays ? 'See the plan' : `Choose ${preset!.days} days`} disabled={!validDays(input.weekdays) || !presetDays} onPress={() => setPreview(true)} />}>
      {preset ? null : <GoalChoice value={input.goal} onChange={change} />}
      <DaysChoice value={input.weekdays} onChange={(weekdays) => change({ weekdays })} />
      <EquipmentChoice value={input.equipment} onChange={change} />
      {preset ? null : <LevelChoice value={input.experience} onChange={(experience) => change({ experience })} />}
    </Screen>
  );
}
