import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Btn, Field, Logo, Screen, Txt, space } from '../design';
import { useStore } from '../core/store';
import { defaultWeekdays } from '../core/programPlan';
import type { PlanInput } from '../core/programPlan';
import type { ExperienceLevel } from '../core/WorkoutBuilderEngine';
import { BodyForm, bodyError } from '../ui/bodyForm';
import type { BodyValues } from '../ui/bodyForm';
import { DaysChoice, EquipmentChoice, GoalChoice, LevelChoice, PlanPreview, validDays } from '../ui/plan';
import { restoreFromFile } from '../ui/restore';

const TITLES = ['', 'About you', 'Your training', 'Your week', 'Your first four weeks'];

export default function Onboarding() {
  // Someone whose profile lost its stats keeps the name they already chose.
  const existing = useStore((s) => s.user);
  const store = useStore.getState;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(existing?.username ?? '');
  const [body, setBody] = useState<BodyValues>({ unit: existing?.weightUnit ?? 'kgs', age: 0, heightCm: 0, weightKg: 0 });
  const [level, setLevel] = useState<ExperienceLevel>('Beginner');
  const [goal, setGoal] = useState<PlanInput['goal']>('Muscle Gain');
  const [equipment, setEquipment] = useState<PlanInput['equipment']>('Full Gym');
  const [days, setDays] = useState(defaultWeekdays(3));
  const [tried, setTried] = useState(false);

  const input = useMemo(() => ({ goal, equipment, experience: level, weekdays: days }), [goal, equipment, level, days]);
  const change = (c: Partial<PlanInput>) => {
    if (c.goal) setGoal(c.goal);
    if (c.equipment) setEquipment(c.equipment);
  };

  const error = step === 0 ? (name.trim() ? null : 'Enter a name to continue.') : step === 1 ? bodyError(body) : step === 3 && !validDays(days) ? 'days' : null;
  const next = () => {
    setTried(true);
    if (error) return;
    setTried(false);
    setStep(step + 1);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const finish = (withPlan: boolean) => {
    store().registerUser(name.trim(), existing?.avatarUri ?? null);
    store().updateUserSettings(body.unit, false);
    if (withPlan) store().adoptPlan(input);
    else {
      store().updateUserSchedule(days);
      store().updateProfile({ goal, equipment });
    }
    // Last, because a profile with stats is what opens the rest of the app.
    store().saveUserStats(body.age, body.weightKg, body.heightCm, level);
  };

  const footer = step === 4 ? (
    <>
      <Btn title="Start with this plan" onPress={() => finish(true)} />
      <Btn title="I will plan my own workouts" kind="quiet" onPress={() => finish(false)} />
    </>
  ) : (
    <>
      {tried && error && step === 1 ? <Txt v="small" c="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}
      <Btn title={step === 0 ? 'Set up my training' : step === 3 ? 'See my plan' : 'Continue'} onPress={next} />
      {step === 0 && !existing ? <Btn title="Restore a backup" kind="quiet" onPress={() => void restoreFromFile(false)} /> : null}
    </>
  );

  return (
    <Screen key={step} title={step ? TITLES[step] : undefined} over={step ? `Step ${step} of 4` : undefined} back={step > 0} onBack={() => setStep(step - 1)} footer={footer}>
      {step === 0 ? (
        <View style={{ paddingTop: 72, gap: space.xl }}>
          <Logo size={72} />
          <View style={{ gap: space.xs }}>
            <Txt v="display">Know what{'\n'}to lift next.</Txt>
            <Txt c="textMuted">FitConnect logs every set and works out your next weight from what you actually lifted. No account, no internet needed.</Txt>
          </View>
          <Field label="Your name" value={name} onChangeText={setName} autoComplete="given-name" maxLength={40} returnKeyType="next" onSubmitEditing={next} error={tried ? error : null} />
        </View>
      ) : null}
      {step === 1 ? <BodyForm value={body} onChange={setBody} /> : null}
      {step === 2 ? <><GoalChoice value={goal} onChange={change} /><LevelChoice value={level} onChange={setLevel} /></> : null}
      {step === 3 ? <><DaysChoice value={days} onChange={setDays} /><EquipmentChoice value={equipment} onChange={change} /></> : null}
      {step === 4 ? <PlanPreview input={input} /> : null}
    </Screen>
  );
}
