import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Btn, Chip, Empty, Field, IconBtn, Row, Screen, Section, Sheet, StepperRow, Txt, confirm, space, toast } from '../../design';
import { useStore } from '../../core/store';
import { estimateMinutes } from '../../core/programPlan';
import { isTimedExercise } from '../../core/timedExercises';
import { primaryMuscleOf } from '../../database/catalog';
import { readTemplate, saveTemplate } from '../../data/templates';
import type { TemplateItem } from '../../data/templates';
import { liftsOf } from '../../data/today';
import { clock, plural } from '../../utils/format';
import { MuscleTile } from '../../ui/bits';
import { ExercisePicker } from '../../ui/ExerciseBrowser';
import { LiftRow } from '../../ui/LiftRow';
import { useProfile } from '../../ui/hooks';
import { useStartWorkout } from '../../ui/start';
import { mutate, useQuery } from '../../ui/useQuery';

const RANGES = ['5', '3-5', '6-8', '8-12', '10-15', '12-20'];
const HOLDS = ['20-40', '30-60', '45-90'];

export default function Template() {
  const params = useLocalSearchParams<{ id: string; planned?: string }>();
  const id = params.id === 'new' ? null : Number(params.id);
  const [editing, setEditing] = useState(id === null);
  const saved = useQuery(() => (id ? readTemplate(id) : null), String(params.id));
  const router = useRouter();

  if (id && !saved) return <Screen back title="Workout"><Section><Empty icon="train" title="This workout is gone" body="It was deleted, or replaced by a restored backup." action="See your workouts" onAction={() => router.replace('/train')} /></Section></Screen>;
  return editing
    ? <Editor id={id} name={saved?.name ?? ''} items={saved?.items ?? []} inPlan={saved?.inPlan ?? false} onClose={() => (id ? setEditing(false) : router.back())} />
    : <Viewer id={id!} name={saved!.name} inPlan={saved!.inPlan} planned={params.planned ? Number(params.planned) : null} onEdit={() => setEditing(true)} />;
}

function Viewer({ id, name, inPlan, planned, onEdit }: { id: number; name: string; inPlan: boolean; planned: number | null; onEdit: () => void }) {
  const router = useRouter();
  const start = useStartWorkout();
  const { user, unit, settings } = useProfile();
  const lifts = useQuery(() => liftsOf(user.id, id, settings), `${id}${unit}${settings.upperStep}${settings.lowerStep}`);

  const remove = async () => {
    if (!(await confirm({ title: `Delete ${name}?`, body: 'Workouts you already logged with it stay in your history.', confirm: 'Delete workout', danger: true }))) return;
    router.back();
    mutate(() => useStore.getState().deleteTemplate(id));
    toast(`${name} deleted.`);
  };

  return (
    <Screen back title={name} over={lifts.length ? `${plural(lifts.length, 'exercise')}, about ${estimateMinutes(lifts)} minutes` : 'No exercises yet'} actions={<IconBtn name="edit" label="Edit workout" onPress={onEdit} />}
      footer={<Btn title="Start workout" icon="play" disabled={!lifts.length} onPress={() => void start(() => useStore.getState().startWorkout(name, id, planned))} />}>
      <Section note={lifts.length ? 'Loads are suggested from what you lifted last. Tap an exercise to see why.' : undefined}>
        {lifts.map((l, i) => <LiftRow key={i} lift={l} unit={unit} onPress={() => router.push(`/exercises/${l.exerciseId}`)} />)}
        {lifts.length === 0 ? <Empty icon="train" title="Nothing in this workout" body="Add exercises to be able to start it." action="Add exercises" onAction={onEdit} /> : null}
      </Section>
      <Section>
        <Row icon="copy" title="Duplicate" detail={inPlan ? 'Makes a separate copy outside your plan' : undefined} onPress={() => {
          const copy = mutate(() => saveTemplate(null, `${name} copy`, readTemplate(id)!.items));
          toast('Copy created.');
          router.replace(`/template/${copy}`);
        }} />
        {inPlan ? null : <Row icon="trash" title="Delete workout" danger onPress={() => void remove()} />}
      </Section>
    </Screen>
  );
}

function Editor({ id, name: initialName, items: initial, inPlan, onClose }: { id: number | null; name: string; items: TemplateItem[]; inPlan: boolean; onClose: () => void }) {
  const router = useRouter();
  const navigation = useNavigation();
  const [name, setName] = useState(initialName);
  const [items, setItems] = useState(initial);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const dirty = saved === null && (name !== initialName || JSON.stringify(items) !== JSON.stringify(initial));

  const leave = () => confirm({ title: 'Discard your changes?', body: 'This workout has changes that are not saved.', confirm: 'Discard changes', cancel: 'Keep editing', danger: true });
  usePreventRemove(dirty, ({ data }) => { void leave().then((yes) => { if (yes) navigation.dispatch(data.action); }); });
  const close = async () => {
    if (!id || !dirty) onClose();
    else if (await leave()) onClose();
  };

  // After the guard above has let go, which happens on the render that follows the save.
  useEffect(() => {
    if (saved === null) return;
    if (id) onClose();
    else router.replace(`/template/${saved}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const save = () => {
    if (!name.trim()) return setError('Give this workout a name.');
    setSaved(mutate(() => saveTemplate(id, name, items)));
    toast(`${name.trim()} saved.`);
  };
  const patch = (i: number, c: Partial<TemplateItem>) => setItems((all) => all.map((x, n) => (n === i ? { ...x, ...c } : x)));
  const move = (i: number, by: number) => {
    setItems((all) => { const next = [...all]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; });
    setOpen(i + by);
  };
  const item = open === null ? null : items[open];

  return (
    <Screen modal onBack={() => void close()} title={id ? 'Edit workout' : 'New workout'} footer={<Btn title="Save workout" disabled={!items.length} onPress={save} />}>
      <Field label="Name" value={name} onChangeText={(v) => { setName(v); setError(null); }} error={error} maxLength={40} placeholder="Upper body, Leg day" />
      {inPlan ? <Txt v="small" c="textMuted">Part of your plan. Changes apply to every remaining week.</Txt> : null}
      <Section title={items.length ? plural(items.length, 'exercise') : 'Exercises'}>
        {items.map((it, i) => (
          <Row key={`${it.exerciseId}-${i}`} lead={<MuscleTile muscle={primaryMuscleOf(it.category)} />} title={it.name} detail={`Rest ${it.restSeconds ? clock(it.restSeconds) : 'as in settings'}`}
            value={`${it.sets ?? 3} × ${it.reps?.replace('-', '–') ?? 'any'}`} unit={isTimedExercise(it.name) ? 'seconds' : 'reps'} onPress={() => setOpen(i)} />
        ))}
        <Row icon="plus" title="Add exercise" onPress={() => setPicking(true)} />
      </Section>

      <ExercisePicker visible={picking} title="Add exercise" onClose={() => setPicking(false)} onPick={(e) => {
        setItems((all) => [...all, { exerciseId: e.id, name: e.name, category: e.category, equipment: e.equipment, sets: 3, reps: isTimedExercise(e.name) ? '30-60' : '8-12', restSeconds: null }]);
        setPicking(false);
      }} />

      <Sheet visible={!!item} onClose={() => setOpen(null)} title={item?.name ?? ''} footer={<Btn title="Done" onPress={() => setOpen(null)} />}>
        {item && open !== null ? (
          <>
            <Section><StepperRow label="Sets" value={item.sets ?? 3} min={1} max={10} onChange={(sets) => patch(open, { sets })} /></Section>
            <Txt v="bodyStrong">{isTimedExercise(item.name) ? 'Seconds to hold' : 'Rep target'}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              {[...new Set([...(isTimedExercise(item.name) ? HOLDS : RANGES), ...(item.reps ? [item.reps] : [])])].map((r) => <Chip key={r} role="radio" label={r.replace('-', ' to ')} on={item.reps === r} onPress={() => patch(open, { reps: r })} />)}
            </View>
            <Section>
              <StepperRow label="Rest" detail={item.restSeconds ? undefined : 'From your settings'} value={item.restSeconds ?? 0} display={item.restSeconds ? clock(item.restSeconds) : 'Auto'} min={0} max={300} step={15} onChange={(r) => patch(open, { restSeconds: r || null })} />
              {open > 0 ? <Row icon="up" title="Move up" onPress={() => move(open, -1)} /> : null}
              {open < items.length - 1 ? <Row icon="down" title="Move down" onPress={() => move(open, 1)} /> : null}
              <Row icon="trash" title="Remove" danger onPress={() => { setItems((all) => all.filter((_, n) => n !== open)); setOpen(null); }} />
            </Section>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
