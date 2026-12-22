import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Block, Btn, Empty, Figures, LineChart, LoadRuler, Row, Screen, Section, Segmented, Txt, space, toast } from '../../design';
import { useStore } from '../../core/store';
import type { ExerciseRow } from '../../core/exerciseSearch';
import { guideFor } from '../../core/exerciseGuide';
import { isLowerBody } from '../../core/progression';
import { isTimedExercise } from '../../core/timedExercises';
import { muscleSegments } from '../../database/catalog';
import { exerciseSessions, repRecords } from '../../data/analytics';
import { liftStatuses, recommendAll } from '../../data/progression';
import { bestWeights } from '../../data/today';
import { compact, dateText, setsText, unitLabel, weightIn, weightText } from '../../utils/format';
import { ActionTag } from '../../ui/bits';
import { useProfile } from '../../ui/hooks';
import { useQuery } from '../../ui/useQuery';

type Measure = 'e1rm' | 'topWeight' | 'volume';
const MEASURE: Record<Measure, string> = { e1rm: 'Estimated one-rep max', topWeight: 'Heaviest set', volume: 'Volume per session' };

export default function ExerciseDetail() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { user, unit, settings } = useProfile();
  const [measure, setMeasure] = useState<Measure>('e1rm');
  const [all, setAll] = useState(false);
  const active = useStore((s) => s.activeSession);
  const key = `${id}${unit}${settings.upperStep}${settings.lowerStep}`;

  const ex = useQuery(() => (useStore.getState().getExercises() as ExerciseRow[]).find((e) => e.id === id), key);
  const sessions = useQuery(() => exerciseSessions(user.id, id, 100), key);
  const progress = useQuery(() => useStore.getState().getExerciseProgress(id), key);
  const reps = useQuery(() => repRecords(user.id, id), key);
  const best = useQuery(() => bestWeights(user.id, [id]).get(id) ?? null, key);
  const rec = useQuery(() => {
    if (!ex) return null;
    // Judged against the rep range it was last prescribed with, as everywhere else.
    const current = liftStatuses(user.id, settings).find((l) => l.exerciseId === id);
    return current?.recommendation ?? recommendAll(user.id, [{ exerciseId: id, name: ex.name, primaryMuscle: ex.primary_muscle }], settings).get(id)!;
  }, key);

  if (!ex) {
    return <Screen back title="Exercise"><Section><Empty icon="search" title="This exercise is no longer here" body="It may have been removed when data was restored." action="Browse exercises" onAction={() => router.replace('/exercises')} /></Section></Screen>;
  }

  const guide = guideFor(ex.name);
  const timed = isTimedExercise(ex.name);
  const [main, ...helpers] = muscleSegments(ex.category);
  const loaded = progress.some((p) => p.topWeight > 0);
  const series = progress.map((p) => ({ label: dateText(p.date, { weekday: false }), value: weightIn(p[measure], unit) }));
  const bestE1rm = Math.max(0, ...progress.map((p) => p.e1rm));
  const shown = all ? sessions : sessions.slice(0, 5);

  const add = () => {
    useStore.getState().addExerciseToSession(id);
    toast(`${ex.name} added to ${active!.name}.`);
    router.push('/workout');
  };

  return (
    <Screen back title={ex.name} over={`${ex.level}, ${ex.equipment.toLowerCase()}`} footer={active && !active.exercises.some((e) => e.exerciseId === id) ? <Btn title="Add to current workout" icon="plus" onPress={add} /> : undefined}>
      {rec && sessions.length ? (
        <Section title="Your next session">
          <Block>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt v="heading" style={{ flex: 1 }}>{rec.headline}</Txt>
              <ActionTag rec={rec} />
            </View>
            {rec.weightKg ? <LoadRuler todayLabel="Next" unit={unitLabel(unit)} step={isLowerBody(ex.primary_muscle) ? settings.lowerStep : settings.upperStep}
              today={weightIn(rec.weightKg, unit)} last={rec.previousWeightKg ? weightIn(rec.previousWeightKg, unit) : null} best={best ? weightIn(best, unit) : null} /> : null}
            <Txt v="small" c="textMuted">{rec.reason}</Txt>
          </Block>
        </Section>
      ) : null}

      {guide ? (
        <Section title="How to do it">
          <Block>
            {([['Set up', guide.setup], ['Move', guide.move], ['Watch for', guide.watch]] as const).map(([h, t]) => (
              <View key={h} style={{ gap: 2 }}><Txt v="smallStrong" c={h === 'Watch for' ? 'warning' : 'primary'}>{h}</Txt><Txt>{t}</Txt></View>
            ))}
          </Block>
        </Section>
      ) : null}

      <Section title="Muscles">
        <Row title={main} detail="Main muscle" />
        {helpers.length ? <Row title={helpers.join(', ')} detail="Also working" /> : null}
      </Section>

      {sessions.length === 0 ? (
        <Section title="Your history"><Empty icon="history" title="Not logged yet" body="After your first session you will see every set here, your progress over time and a suggested weight for the next one." /></Section>
      ) : (
        <>
          {loaded ? (
            <Section title="Progress">
              <Block>
                <Segmented label="Measure" value={measure} onChange={setMeasure} options={[{ value: 'e1rm', label: 'Est. max' }, { value: 'topWeight', label: 'Heaviest' }, { value: 'volume', label: 'Volume' }]} />
                <LineChart name={MEASURE[measure]} data={series} unit={unitLabel(unit)} format={(v) => (measure === 'volume' ? compact(v) : String(v))} />
                <Txt v="small" c="textMuted">{measure === 'e1rm' ? 'What your best set each session suggests you could lift once. An estimate, most reliable under ten reps.' : measure === 'topWeight' ? 'The heaviest working set of each session.' : 'Weight times reps, added up over the session.'}</Txt>
              </Block>
              <Figures items={[
                { label: 'heaviest set', value: best ? weightText(best, unit) : '0', unit: unitLabel(unit) },
                { label: 'estimated max', value: weightText(bestE1rm, unit), unit: unitLabel(unit) },
                { label: 'sessions', value: String(progress.length) },
              ]} />
            </Section>
          ) : null}
          <Section title={loaded ? 'Best at each rep count' : 'Best set'}>
            {(loaded ? reps.filter((r) => r.weight > 0) : reps.slice(-1)).map((r) => (
              <Row key={r.reps} title={loaded ? `${r.reps} ${r.reps === 1 ? 'rep' : 'reps'}` : dateText(r.date)} detail={loaded ? dateText(r.date) : undefined}
                value={loaded ? weightText(r.weight, unit) : String(r.reps)} unit={loaded ? unitLabel(unit) : timed ? 'seconds' : 'reps'} />
            ))}
          </Section>
          <Section title="Every session" action={sessions.length > 5 ? (all ? 'Show fewer' : `All ${sessions.length}`) : undefined} onAction={() => setAll(!all)}>
            {shown.map((x) => (
              <Row key={x.sessionId} title={dateText(x.date)} detail={`${x.name}\n${setsText(x.sets.filter((q) => !q.is_warmup), unit, timed)}`} detailLines={4} onPress={() => router.push(`/history/${x.sessionId}`)} />
            ))}
          </Section>
        </>
      )}
      <View style={{ height: space.xs }} />
    </Screen>
  );
}
