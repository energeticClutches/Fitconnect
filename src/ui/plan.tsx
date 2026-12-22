import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Block, DayPicker, Row, Section, Segmented, Txt, space } from '../design';
import { EQUIPMENT_ACCESS, GOALS, MAX_DAYS, MIN_DAYS, estimateMinutes } from '../core/programPlan';
import type { PlanInput } from '../core/programPlan';
import type { ExperienceLevel } from '../core/WorkoutBuilderEngine';
import { isTimedExercise } from '../core/timedExercises';
import { previewPlan } from '../data/programs';
import { DAYS_LONG } from '../utils/format';

export const LEVELS: { value: ExperienceLevel; detail: string }[] = [
  { value: 'Beginner', detail: 'Under a year of regular training' },
  { value: 'Intermediate', detail: 'One to three years, comfortable with the main lifts' },
  { value: 'Advanced', detail: 'Several years, progress comes slowly' },
  { value: 'Expert', detail: 'Competitive or close to it' },
];

type Change = (changes: Partial<PlanInput>) => void;

export const GoalChoice = ({ value, onChange }: { value: PlanInput['goal']; onChange: Change }) => (
  <Section title="Goal">
    {GOALS.map((g) => <Row key={g.value} title={g.value} detail={g.detail} selected={g.value === value} onPress={() => onChange({ goal: g.value })} />)}
  </Section>
);

export const EquipmentChoice = ({ value, onChange }: { value: PlanInput['equipment']; onChange: Change }) => (
  <Section title="Equipment">
    {EQUIPMENT_ACCESS.map((e) => <Row key={e.value} title={e.value} detail={e.detail} selected={e.value === value} onPress={() => onChange({ equipment: e.value })} />)}
  </Section>
);

export const LevelChoice = ({ value, onChange }: { value: ExperienceLevel; onChange: (v: ExperienceLevel) => void }) => (
  <Section title="Experience">
    {LEVELS.map((l) => <Row key={l.value} title={l.value} detail={l.detail} selected={l.value === value} onPress={() => onChange(l.value)} />)}
  </Section>
);

export const validDays = (days: number[]) => days.length >= MIN_DAYS && days.length <= MAX_DAYS;

export const DaysChoice = ({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) => (
  <Section title="Training days" bare>
    <DayPicker value={value} onChange={onChange} />
    <Txt v="small" c={validDays(value) ? 'textMuted' : 'danger'}>
      {validDays(value) ? `${value.length} days a week. Your streak counts these days; the others are rest.` : `Choose between ${MIN_DAYS} and ${MAX_DAYS} days.`}
    </Txt>
  </Section>
);

export const repsText = (reps: string | null | undefined, name: string): string =>
  !reps ? '' : `${reps.replace('-', ' to ')} ${isTimedExercise(name) ? 'sec' : 'reps'}`;

/** The plan as it will be scheduled, one training day at a time. */
export function PlanPreview({ input }: { input: PlanInput }) {
  const plan = useMemo(() => previewPlan(input), [input]);
  const [index, setIndex] = useState(0);
  const day = plan.days[Math.min(index, plan.days.length - 1)];
  return (
    <View style={{ gap: space.md }}>
      <Segmented label="Training day" value={plan.days.indexOf(day)} onChange={setIndex}
        options={plan.days.map((d, i) => ({ value: i, label: DAYS_LONG[d.weekday].slice(0, 3) }))} />
      <Section>
        <Block style={{ gap: 2 }}>
          <Txt v="heading">{day.name}</Txt>
          <Txt v="small" c="textMuted">{day.focus}. About {estimateMinutes(day.exercises)} minutes.</Txt>
        </Block>
        {day.exercises.map((e) => (
          <Row key={e.name} title={e.name} detail={`Rest ${e.restSeconds} s`} value={`${e.sets} × ${e.reps.replace('-', '–')}`} unit={isTimedExercise(e.name) ? 'seconds' : 'reps'} />
        ))}
      </Section>
    </View>
  );
}
