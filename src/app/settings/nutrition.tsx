import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Btn, NumRow, Screen, Section, Segmented, Txt } from '../../design';
import { useStore } from '../../core/store';
import { nutritionTargets } from '../../core/nutrition';
import { grouped } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { mutate } from '../../ui/useQuery';

export default function NutritionTargets() {
  const router = useRouter();
  const { user, preferences } = useProfile();
  const stats = useStore((s) => s.latestStats)!;
  const [sex, setSex] = useState(preferences.sex);
  const [kcal, setKcal] = useState(preferences.kcalTarget ?? 0);
  const [protein, setProtein] = useState(preferences.proteinTarget ?? 0);
  const auto = nutritionTargets({ age: stats.age, weightKg: stats.weight, heightCm: stats.height, trainingDays: user.scheduledWorkoutDays.length, goal: user.goal, sex });
  const low = kcal > 0 && kcal < 1200;
  const save = () => {
    mutate(() => useStore.getState().updatePreferences({ sex, kcalTarget: kcal || null, proteinTarget: protein || null }));
    router.back();
  };
  return (
    <Screen modal title="Nutrition targets" footer={<Btn title="Save targets" disabled={low} onPress={save} />}>
      <Section title="Estimate for" bare note="The energy formula differs by sex. Without an answer the midpoint is used.">
        <Segmented label="Sex used in the estimate" value={sex ?? 'none'} onChange={(v) => setSex(v === 'none' ? null : v)} options={[{ value: 'none' as const, label: 'Not set' }, { value: 'female' as const, label: 'Female' }, { value: 'male' as const, label: 'Male' }]} />
      </Section>
      <Section title="Your own targets" note={`Leave empty to use the estimate: ${grouped(auto.kcal)} kcal and ${auto.protein} g of protein, from your age, height, weight, training days and goal.`}>
        <NumRow label="Energy" unit="kcal" value={kcal} placeholder={String(auto.kcal)} onCommit={setKcal} />
        <NumRow label="Protein" unit="g" value={protein} placeholder={String(auto.protein)} onCommit={setProtein} />
      </Section>
      {low ? <Txt v="small" c="danger">Targets under 1,200 kcal are not safe to follow without medical advice, so they cannot be set here.</Txt> : null}
      <Txt v="small" c="textMuted">The estimate never goes below what you need to maintain your weight. It is a starting point, not medical advice.</Txt>
    </Screen>
  );
}
