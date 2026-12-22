import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Chips, Empty, Field, Row, Screen, Section, Segmented, Sheet, Txt, space, toast } from '../design';
import { useStore } from '../core/store';
import { BODY_PARTS, EQUIPMENT_OPTIONS, WorkoutBuilderEngine } from '../core/WorkoutBuilderEngine';
import type { ExperienceLevel, GeneratedWorkout, IntensityLevel } from '../core/WorkoutBuilderEngine';
import { isTimedExercise } from '../core/timedExercises';
import { MuscleTile } from '../ui/bits';
import { OneOf } from '../ui/ExerciseBrowser';
import { useProfile } from '../ui/hooks';
import { useStartWorkout } from '../ui/start';
import { mutate } from '../ui/useQuery';

const MINUTES = [15, 30, 45, 60, 75, 90];
const INTENSITY: IntensityLevel[] = ['Light', 'Moderate', 'High', 'Extreme'];
const EQUIPMENT: Record<string, string[]> = { 'Full Gym': ['Full Gym'], Dumbbells: ['Dumbbell', 'Kettlebell'], Bodyweight: ['Bodyweight'] };

/** Holds are counted in seconds, so the builder's rep range would ask for a ten-second plank. */
const inSeconds = (w: GeneratedWorkout): GeneratedWorkout => ({ ...w, exercises: w.exercises.map((e) => (isTimedExercise(e.name) ? { ...e, reps: '30-60' } : e)) });

export default function Builder() {
  const router = useRouter();
  const start = useStartWorkout();
  const { user } = useProfile();
  const level = (useStore((s) => s.latestStats?.experience) ?? 'Beginner') as ExperienceLevel;
  const [part, setPart] = useState(BODY_PARTS[0].name);
  const [focus, setFocus] = useState<string[]>([]);
  const [equipment, setEquipment] = useState<string[]>(EQUIPMENT[user.equipment ?? 'Full Gym']);
  const [minutes, setMinutes] = useState(45);
  const [intensity, setIntensity] = useState<IntensityLevel>('Moderate');
  const [workout, setWorkout] = useState<GeneratedWorkout | null>(null);
  const [name, setName] = useState<string | null>(null);

  const muscles = BODY_PARTS.find((b) => b.name === part)?.muscles ?? [];
  const build = () => setWorkout(inSeconds(WorkoutBuilderEngine.generate({ bodyPart: part, muscleFocus: focus.length ? focus : muscles, experience: level, intensity, equipment, durationMinutes: minutes })));
  // "Full Gym" already means everything, so it and the single items replace each other.
  const pickEquipment = (next: string[]) => {
    const added = next.find((e) => !equipment.includes(e));
    const list = added === 'Full Gym' ? ['Full Gym'] : next.filter((e) => e !== 'Full Gym');
    setEquipment(list.length ? list : ['Full Gym']);
  };

  if (workout) {
    return (
      <Screen modal onBack={() => setWorkout(null)} title={workout.name} over={`About ${workout.estimatedDuration} minutes`} footer={workout.exercises.length ? (
        <>
          <Btn title="Start workout" icon="play" onPress={() => void start(() => useStore.getState().startGeneratedWorkout(workout))} />
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            <Btn title="Shuffle" icon="swap" kind="plain" small style={{ flex: 1 }} onPress={build} />
            <Btn title="Save for later" kind="plain" small style={{ flex: 1 }} onPress={() => setName(workout.name)} />
          </View>
        </>
      ) : undefined}>
        <Section>
          {workout.exercises.map((e) => (
            <Row key={e.exerciseId} title={e.name} lead={<MuscleTile muscle={e.primaryMuscle} />} detail={`${e.equipment}. Rest\u00a0${e.restSeconds}\u00a0s`} value={`${e.sets} × ${e.reps.replace('-', '–')}`} unit={isTimedExercise(e.name) ? 'seconds' : 'reps'} onPress={() => router.push(`/exercises/${e.exerciseId}`)} />
          ))}
          {workout.exercises.length === 0 ? <Empty icon="search" title="Nothing fits those choices" body="No exercise in the library trains that with the equipment you picked." action="Change the choices" onAction={() => setWorkout(null)} /> : null}
        </Section>
        <Sheet visible={name !== null} onClose={() => setName(null)} title="Save for later" footer={<Btn title="Save workout" disabled={!name?.trim()} onPress={() => { mutate(() => useStore.getState().saveGeneratedTemplate(workout, (name ?? '').trim())); setName(null); toast('Saved to your workouts.'); }} />}>
          <Field label="Name" value={name ?? ''} onChangeText={setName} maxLength={40} />
        </Sheet>
      </Screen>
    );
  }

  return (
    <Screen modal title="Build a workout" footer={<Btn title="Build it" onPress={build} />}>
      <Section title="Body part" bare><OneOf label="Body part" options={BODY_PARTS.map((b) => b.name)} value={part} onChange={(p) => { setPart(p); setFocus([]); }} /></Section>
      {muscles.length > 1 ? <Section title="Focus" bare note="Leave empty to cover all of them."><Chips options={muscles} value={focus} onChange={setFocus} /></Section> : null}
      <Section title="Time" bare><Segmented label="Minutes" value={minutes} onChange={setMinutes} options={MINUTES.map((m) => ({ value: m, label: `${m}` }))} /><Txt v="small" c="textMuted">Minutes, rest included.</Txt></Section>
      <Section title="Intensity" bare><Segmented label="Intensity" value={intensity} onChange={setIntensity} options={INTENSITY.map((i) => ({ value: i, label: i }))} /></Section>
      <Section title="Equipment" bare><Chips options={EQUIPMENT_OPTIONS} value={equipment} onChange={pickEquipment} /></Section>
      <Section><Block><Txt v="small" c="textMuted">Built for your level, {level.toLowerCase()}. Harder exercises are used only when there is nothing easier that fits. Change your level in Profile.</Txt></Block></Section>
    </Screen>
  );
}
