import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { BarChart, BarList, Block, Chip, Empty, Figures, LineChart, Row, Screen, Section, Segmented, Txt, space } from '../../design';
import { useStore } from '../../core/store';
import { bodyweightHistory } from '../../data/profile';
import { dailyTotals, mainLifts, mondayOf, monthlyTotals, muscleLoads, recentRecords, strengthChange, weeklyTotals } from '../../data/analytics';
import { liftStatuses } from '../../data/progression';
import { addDaysToDateStr, todayLocalStr } from '../../utils/dateUtils';
import { MONTHS, compact, dateText, plural, unitLabel, weightIn, weightText } from '../../utils/format';
import { TrainingMap } from '../../ui/TrainingMap';
import { useProfile } from '../../ui/hooks';
import { useQuery } from '../../ui/useQuery';

type Measure = 'volume' | 'sessions' | 'minutes';

export default function Progress() {
  const router = useRouter();
  const { user, unit, settings } = useProfile();
  const today = todayLocalStr();
  const [period, setPeriod] = useState<'weeks' | 'months'>('weeks');
  const [measure, setMeasure] = useState<Measure>('volume');
  const [span, setSpan] = useState<7 | 28 | 90>(7);
  const [lift, setLift] = useState<number | null>(null);
  const key = `${today}${unit}`;

  const total = useQuery(() => useStore.getState().getHomeSummary().totalSessions, key);
  const recent = useQuery(() => {
    const sum = (from: number, to: number) => dailyTotals(user.id, addDaysToDateStr(today, -from), addDaysToDateStr(today, -to)).reduce((a, d) => ({ n: a.n + d.sessions, v: a.v + d.volumeKg }), { n: 0, v: 0 });
    return { now: sum(27, 0), before: sum(55, 28) };
  }, key);
  const strength = useQuery(() => strengthChange(user.id, 28), key);
  const periods = useQuery(() => (period === 'weeks' ? weeklyTotals(user.id, 12) : monthlyTotals(user.id, 12)), key + period);
  const lifts = useQuery(() => mainLifts(user.id, addDaysToDateStr(today, -180)), key);
  const liftId = lifts.some((l) => l.id === lift) ? lift! : lifts[0]?.id;
  const curve = useQuery(() => (liftId ? useStore.getState().getExerciseProgress(liftId) : []), `${key}${liftId}`);
  const muscles = useQuery(() => muscleLoads(user.id, addDaysToDateStr(today, 1 - span), today), key + span);
  const next = useQuery(() => liftStatuses(user.id, settings), `${key}${settings.upperStep}${settings.lowerStep}`);
  const records = useQuery(() => recentRecords(user.id, 3), key);
  const weights = useQuery(() => bodyweightHistory(user.id), key);

  const up = next.filter((l) => l.recommendation.action === 'increase').length;
  const stuck = next.filter((l) => l.recommendation.plateau || l.recommendation.action === 'deload').length;

  const bodyweight = (
    <Section title="Bodyweight" action="Log weight" onAction={() => router.push('/bodyweight')}>
      <Block>
        <LineChart name="Bodyweight" unit={unitLabel(unit)} format={String} height={110} data={weights.slice(-60).map((w) => ({ label: dateText(w.date, { weekday: false }), value: weightIn(w.weight, unit) }))} />
      </Block>
    </Section>
  );

  if (!total) {
    return (
      <Screen title="Progress">
        <Section><Empty icon="progress" title="Your progress starts with one workout" body="Volume, strength, muscle balance and records are all worked out from the sets you log." action="Choose a workout" onAction={() => router.navigate('/train')} /></Section>
        {bodyweight}
      </Screen>
    );
  }

  const change = (now: number, before: number) => (before > 0 ? `${now >= before ? '+' : '−'}${Math.abs(Math.round((now / before - 1) * 100))}%` : null);
  const volumeChange = change(recent.now.v, recent.before.v);
  const value = (p: (typeof periods)[number]) => (measure === 'volume' ? weightIn(p.volumeKg, unit) : measure === 'sessions' ? p.sessions : Math.round(p.seconds / 60));
  const label = (start: string) => (period === 'months' ? MONTHS[Number(start.slice(5, 7)) - 1].slice(0, 3) : start === mondayOf(today) ? 'This week' : `Week of ${dateText(start, { weekday: false })}`);

  return (
    <Screen title="Progress">
      <Section title="Last 4 weeks" note={volumeChange ? `Volume is ${volumeChange} on the four weeks before.` : undefined}>
        <Figures items={[
          { label: 'workouts', value: String(recent.now.n) },
          { label: `${unitLabel(unit)} volume`, value: compact(weightIn(recent.now.v, unit)) },
          strength
            ? { label: `strength, ${plural(strength.lifts, 'lift')}`, value: `${strength.percent >= 0 ? '+' : '−'}${Math.abs(strength.percent).toFixed(1)}%`, color: strength.percent > 0.05 ? 'success' as const : undefined }
            : { label: 'strength, after 4 more weeks', value: '–' },
        ]} />
      </Section>

      <Section title="What to lift next" action="All lifts" onAction={() => router.push('/lifts')}>
        <Row icon="up" title={`${plural(up, 'lift')} ready to go up`} detail="You hit every target twice running" onPress={() => router.push('/lifts')} />
        {stuck ? <Row icon="info" title={`${plural(stuck, 'lift')} stuck`} detail="No new best in two weeks or more" detailColor="warning" onPress={() => router.push('/lifts')} /> : null}
      </Section>

      <Section title="Consistency" action="Calendar" onAction={() => router.push('/calendar')}><Block><TrainingMap /></Block></Section>

      <Section title="Training load">
        <Block>
          <Segmented label="Measure" value={measure} onChange={setMeasure} options={[{ value: 'volume', label: 'Volume' }, { value: 'sessions', label: 'Workouts' }, { value: 'minutes', label: 'Time' }]} />
          <BarChart name={`Training ${measure} by ${period === 'weeks' ? 'week' : 'month'}`} unit={measure === 'volume' ? unitLabel(unit) : measure === 'minutes' ? 'min' : periods[11] && value(periods[11]) === 1 ? 'workout' : 'workouts'}
            format={compact} data={periods.map((p) => ({ label: label(p.start), value: value(p) }))} />
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            <Chip role="radio" label="12 weeks" on={period === 'weeks'} onPress={() => setPeriod('weeks')} />
            <Chip role="radio" label="12 months" on={period === 'months'} onPress={() => setPeriod('months')} />
          </View>
        </Block>
      </Section>

      {liftId ? (
        <Section title="Strength" action="Details" onAction={() => router.push(`/exercises/${liftId}`)} note="Estimated one-rep max from your best set in each session.">
          <Block>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              {lifts.map((l) => <Chip key={l.id} role="radio" label={l.name} on={l.id === liftId} onPress={() => setLift(l.id)} />)}
            </View>
            <LineChart name={`Estimated max, ${lifts.find((l) => l.id === liftId)?.name}`} unit={unitLabel(unit)} format={String} data={curve.map((p) => ({ label: dateText(p.date, { weekday: false }), value: weightIn(p.e1rm, unit) }))} />
          </Block>
        </Section>
      ) : null}

      <Section title="Sets per muscle" note="A set counts fully for the main muscle and half for each helper.">
        <Block>
          <Segmented label="Period" value={span} onChange={setSpan} options={[{ value: 7, label: '7 days' }, { value: 28, label: '28 days' }, { value: 90, label: '90 days' }]} />
          {muscles.length ? <BarList items={muscles.map((m) => ({ label: m.muscle, value: m.sets }))} format={(v) => String(Math.round(v * 10) / 10)} unit="sets" /> : <Txt c="textMuted">No working sets in the last {span} days.</Txt>}
        </Block>
      </Section>

      {records.length ? (
        <Section title="Records" action="All records" onAction={() => router.push('/records')}>
          {records.map((r) => <Row key={r.id} icon="record" title={r.name} detail={dateText(r.achieved_at)} value={r.weight > 0 ? weightText(r.weight, unit) : String(r.reps)} unit={r.weight > 0 ? `${unitLabel(unit)} × ${r.reps}` : 'reps'} onPress={() => router.push(`/exercises/${r.exercise_id}`)} />)}
        </Section>
      ) : null}
      {bodyweight}
      <Section>
        <Row icon="history" title="Workout history" detail={plural(total, 'workout')} onPress={() => router.push('/history')} />
        <Row icon="target" title="Challenges and milestones" onPress={() => router.push('/challenges')} />
      </Section>
    </Screen>
  );
}
