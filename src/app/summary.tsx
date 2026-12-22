import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Field, Figures, Icon, Row, Screen, Section, Sheet, Txt, haptic, space, toast } from '../design';
import { useStore } from '../core/store';
import { workoutMilestones } from '../core/challenges';
import { workoutDays } from '../data/analytics';
import { todayLocalStr } from '../utils/dateUtils';
import { compact, unitLabel, weightIn } from '../utils/format';
import { ActionTag } from '../ui/bits';
import { useProfile } from '../ui/hooks';
import { mutate, useQuery } from '../ui/useQuery';

export default function Summary() {
  const router = useRouter();
  const { user, unit } = useProfile();
  const m = useStore((s) => s.recentCompletedMetrics);
  const streak = useQuery(() => useStore.getState().getStreakData(user.scheduledWorkoutDays));
  const days = useQuery(() => workoutDays(user.id));
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(m?.name ?? '');

  useEffect(() => {
    if (!m) router.replace('/today');
    else if (m.newPrCount) haptic('success');
  }, [m, router]);
  if (!m) return null;

  const records = m.newPrList.filter((r) => r.isNew);
  // Only a milestone reached by this very session.
  const milestone = workoutMilestones(days, todayLocalStr()).find((x) => x.reachedOn && days.length > 0 && (x.title === `${days.length} workouts` || (days.length === 1 && x.title === 'First workout')));

  const save = () => {
    if (!name.trim()) return;
    mutate(() => useStore.getState().saveSessionAsTemplate(m.sessionId, name.trim()));
    setNaming(false);
    toast(`${name.trim()} saved to your workouts.`);
  };

  return (
    <Screen footer={<><Btn title="Done" onPress={() => router.replace('/today')} /><Btn title="Save as a workout to reuse" kind="quiet" onPress={() => setNaming(true)} /></>}>
      <View style={{ paddingTop: space.lg, gap: space.xs }}>
        <Icon name="check" size={40} color="success" />
        <Txt v="display">{m.name}{'\n'}is done.</Txt>
        {streak && streak.current > 0 ? <Txt c="textMuted">{streak.current}-day streak. {streak.done} of {streak.target} workouts this week.</Txt> : null}
      </View>

      <Section>
        <Figures items={[
          { label: 'minutes', value: String(Math.max(1, Math.round(m.durationSeconds / 60))) },
          { label: 'working sets', value: String(m.workingSets) },
          { label: `${unitLabel(unit)} volume`, value: compact(weightIn(m.totalVolume, unit)) },
        ]} />
      </Section>

      {milestone ? <Section><Row icon="target" title={milestone.title} detail="Milestone reached today" onPress={() => router.push('/challenges')} /></Section> : null}

      {records.length ? (
        <Section title={records.length === 1 ? 'New record' : `${records.length} new records`}>
          {records.map((r, i) => <Row key={i} icon="record" title={r.exerciseName} value={String(r.weight)} unit={`${unitLabel(unit)} × ${r.reps}`} />)}
        </Section>
      ) : null}

      {m.next.length ? (
        <Section title="Next time">
          {m.next.map((n) => (
            <Block key={n.exerciseName} style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                <Txt v="bodyStrong" style={{ flex: 1 }}>{n.exerciseName}</Txt>
                <ActionTag rec={n.recommendation} />
              </View>
              <Txt v="smallStrong">{n.recommendation.headline}</Txt>
              <Txt v="small" c="textMuted">{n.recommendation.reason}</Txt>
            </Block>
          ))}
        </Section>
      ) : null}

      <Sheet visible={naming} onClose={() => setNaming(false)} title="Save as a workout" footer={<Btn title="Save workout" disabled={!name.trim()} onPress={save} />}>
        <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoFocus onSubmitEditing={save} />
        <Txt v="small" c="textMuted">Keeps the exercises, sets, rep targets and rest times.</Txt>
      </Sheet>
    </Screen>
  );
}
