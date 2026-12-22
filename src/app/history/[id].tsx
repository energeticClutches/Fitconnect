import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Block, Btn, Empty, Field, Figures, IconBtn, Row, Screen, Section, Sheet, StepperRow, Tap, Txt, confirm, space, toast } from '../../design';
import { useStore } from '../../core/store';
import { isTimedExercise } from '../../core/timedExercises';
import { deleteSession, updateSessionReview } from '../../data/analytics';
import { syncReminders } from '../../data/reminders';
import { getDatabase } from '../../database/database';
import { clock, compact, dateText, plural, unitLabel, weightIn, weightText } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { mutate, useQuery } from '../../ui/useQuery';

interface SetRow { id: number; set_index: number; weight: number; reps: number; is_completed: number; is_warmup: number; is_failure: number; is_drop: number; rpe: number | null }
interface Detail { id: number; name: string; duration_seconds: number; volume: number; intensity_rating: number; notes: string | null; completed_at: string; exercises: { workout_exercise_id: number; exercise_id: number; name: string; target_reps: string | null; superset_group: number | null; sets: SetRow[] }[] }

export default function WorkoutDetail() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { user, unit } = useProfile();
  const w = useQuery(() => useStore.getState().getWorkoutDetails(id) as Detail | null, id);
  const records = useQuery(() => new Set(getDatabase().getAllSync<{ exercise_id: number }>(
    'SELECT exercise_id FROM PersonalRecord WHERE user_id = ? AND achieved_at = (SELECT completed_at FROM WorkoutSession WHERE id = ?);', [user.id, id]).map((r) => r.exercise_id)), id);
  const [sheet, setSheet] = useState<'edit' | 'save' | null>(null);
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState('');

  if (!w) return <Screen back title="Workout"><Section><Empty icon="history" title="This workout is gone" body="It was deleted, or replaced by a restored backup." action="See history" onAction={() => router.replace('/history')} /></Section></Screen>;

  const open = (which: 'edit' | 'save') => { setName(w.name); setRating(w.intensity_rating ?? 0); setNotes(w.notes ?? ''); setSheet(which); };
  const save = () => {
    if (sheet === 'edit') mutate(() => updateSessionReview(id, name.trim(), rating, notes.trim()));
    else mutate(() => useStore.getState().saveSessionAsTemplate(id, name.trim()));
    toast(sheet === 'edit' ? 'Workout updated.' : `${name.trim()} saved to your workouts.`);
    setSheet(null);
  };
  const remove = async () => {
    setSheet(null);
    if (!(await confirm({ title: 'Delete this workout?', body: `${w.name} on ${dateText(w.completed_at)} and any records it set will be removed. This cannot be undone.`, confirm: 'Delete workout', danger: true }))) return;
    router.back();
    mutate(() => deleteSession(id));
    void syncReminders();
    toast('Workout deleted.');
  };
  const working = w.exercises.flatMap((e) => e.sets).filter((x) => x.is_completed && !x.is_warmup).length;

  return (
    <Screen back title={w.name} over={dateText(w.completed_at)} actions={<IconBtn name="edit" label="Edit workout" onPress={() => open('edit')} />}
      footer={<Btn title="Save as a workout to reuse" kind="plain" onPress={() => open('save')} />}>
      <Section>
        <Figures items={[
          { label: 'minutes', value: String(Math.max(1, Math.round(w.duration_seconds / 60))) },
          { label: 'working sets', value: String(working) },
          { label: `${unitLabel(unit)} volume`, value: compact(weightIn(w.volume, unit), 1000) },
          ...(w.intensity_rating ? [{ label: 'effort', value: String(w.intensity_rating), unit: '/10' }] : []),
        ]} />
        {w.notes ? <Block><Txt>{w.notes}</Txt></Block> : null}
      </Section>
      {w.exercises.map((ex) => {
        let n = 0;
        const timed = isTimedExercise(ex.name);
        return (
          <Section key={ex.workout_exercise_id}>
            <Row title={ex.name} detail={[ex.target_reps && `Target ${ex.target_reps.replace('-', ' to ')} ${timed ? 'seconds' : 'reps'}`, ex.superset_group && 'Superset', records.has(ex.exercise_id) && 'New record'].filter(Boolean).join('. ') || undefined}
              detailColor={records.has(ex.exercise_id) ? 'targetText' : 'textMuted'} onPress={() => router.push(`/exercises/${ex.exercise_id}`)} />
            <Block style={{ gap: space.xs }}>
              {ex.sets.map((x) => {
                if (!x.is_warmup) n++;
                const kind = x.is_warmup ? 'Warm-up' : x.is_drop ? 'Drop set' : x.is_failure ? `Set ${n}, to failure` : `Set ${n}`;
                return (
                  <View key={x.id} style={{ flexDirection: 'row', alignItems: 'baseline', opacity: x.is_completed ? 1 : 0.6 }} accessible>
                    <Txt v="small" c="textMuted" style={{ flex: 1 }}>{kind}{x.is_completed ? '' : ', not done'}{x.rpe ? `, RPE ${x.rpe}` : ''}</Txt>
                    <Txt v="figure">{timed ? clock(x.reps) : x.weight > 0 ? `${weightText(x.weight, unit)} × ${x.reps}` : plural(x.reps, 'rep')}</Txt>
                  </View>
                );
              })}
            </Block>
          </Section>
        );
      })}
      <Tap onPress={() => void remove()} label="Delete workout" style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><Txt v="bodyStrong" c="danger">Delete workout</Txt></Tap>

      <Sheet visible={sheet !== null} onClose={() => setSheet(null)} title={sheet === 'edit' ? 'Edit workout' : 'Save as a workout'} footer={<Btn title="Save" disabled={!name.trim()} onPress={save} />}>
        <Field label="Name" value={name} onChangeText={setName} maxLength={40} />
        {sheet === 'edit' ? (
          <>
            <StepperRow label="Effort" detail="0 leaves it unrated" value={rating} min={0} max={10} onChange={setRating} />
            <Field label="Notes" value={notes} onChangeText={setNotes} multiline maxLength={500} />
            <Txt v="small" c="textMuted">Logged sets are kept as they were, because your records and suggested weights come from them.</Txt>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
