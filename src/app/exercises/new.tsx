import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Btn, Chips, Field, Screen, Section, Txt, errorText, toast } from '../../design';
import { useStore } from '../../core/store';
import { EQUIPMENT, LEVEL_NAMES, MUSCLES, OneOf } from '../../ui/ExerciseBrowser';
import { mutate } from '../../ui/useQuery';

export default function NewExercise() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [primary, setPrimary] = useState<string>('Chest');
  const [others, setOthers] = useState<string[]>([]);
  const [equipment, setEquipment] = useState('Barbell');
  const [level, setLevel] = useState('Beginner');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError('Give the exercise a name.');
    try {
      const id = mutate(() => useStore.getState().addCustomExercise(name, [primary, ...others.filter((m) => m !== primary)].join(', '), equipment, level));
      toast(`${name.trim()} added.`);
      router.replace(`/exercises/${id}`);
    } catch (e) {
      setError(errorText(e, 'That exercise could not be saved.'));
    }
  };

  return (
    <Screen title="Your own exercise" modal footer={<Btn title="Add exercise" onPress={save} />}>
      <Field label="Name" value={name} onChangeText={(v) => { setName(v); setError(null); }} error={error} maxLength={50} autoFocus />
      <Section title="Main muscle" bare note="Decides how fast its weight goes up: lower-body lifts take bigger steps.">
        <OneOf label="Main muscle" options={MUSCLES} value={primary} onChange={setPrimary} />
      </Section>
      <Section title="Also works" bare>
        <Chips options={MUSCLES.filter((m) => m !== primary)} value={others} onChange={setOthers} />
      </Section>
      <Section title="Equipment" bare><OneOf label="Equipment" options={EQUIPMENT} value={equipment} onChange={setEquipment} /></Section>
      <Section title="Level" bare><OneOf label="Level" options={LEVEL_NAMES} value={level} onChange={setLevel} /></Section>
      <Txt v="small" c="textMuted">It joins search, workouts, records and progress like any other exercise.</Txt>
    </Screen>
  );
}
