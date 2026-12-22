import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Meter, Notice, Row, Screen, SearchField, Section, Tap, Txt } from '../../design';
import { useStore } from '../../core/store';
import { activeProgram, plannedSessions } from '../../data/programs';
import { listTemplates } from '../../data/templates';
import { addDaysToDateStr, todayLocalStr } from '../../utils/dateUtils';
import { plural, relativeDay } from '../../utils/format';
import { mondayOf } from '../../data/analytics';
import { useProfile } from '../../ui/hooks';
import { useStartWorkout } from '../../ui/start';
import { STATUS } from '../../ui/planStatus';
import { useQuery } from '../../ui/useQuery';

export default function Train() {
  const router = useRouter();
  const start = useStartWorkout();
  const { user } = useProfile();
  const session = useStore((s) => s.activeSession);
  const today = todayLocalStr();
  const program = useQuery(() => activeProgram(user.id), today);
  const all = useQuery(() => (program ? plannedSessions(program.id) : []), `${today}${program?.id}`);
  const templates = useQuery(listTemplates);
  const monday = mondayOf(today);
  const week = all.filter((p) => p.date >= monday && p.date <= addDaysToDateStr(monday, 6));
  const done = all.filter((p) => p.status === 'done').length;

  return (
    <Screen title="Train">
      <Tap onPress={() => router.push('/exercises')} label="Search exercises">
        <View pointerEvents="none"><SearchField value="" onChange={() => undefined} placeholder="Search 115 exercises" /></View>
      </Tap>

      {session ? (
        <Notice icon="timer" tone="target" title={`${session.name} is running`}><Btn title="Resume workout" small onPress={() => router.push('/workout')} /></Notice>
      ) : null}

      {program ? (
        <Section title={program.name} action="Whole plan" onAction={() => router.push('/plan')}>
          <Block>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt v="small" c="textMuted">{done} of {all.length} sessions done</Txt>
              <Txt v="small" c="textMuted">{program.weeks} weeks</Txt>
            </View>
            <Meter value={all.length ? done / all.length : 0} label="Plan progress" />
          </Block>
          {week.map((p) => (
            <Row key={p.id} title={p.name} icon={STATUS[p.status].icon} detail={`${relativeDay(p.date)}. ${p.status === 'planned' ? p.exerciseNames : STATUS[p.status].word}`} detailLines={1}
              detailColor={p.status === 'missed' ? 'danger' : 'textMuted'} onPress={() => (p.sessionId ? router.push(`/history/${p.sessionId}`) : router.push(`/template/${p.templateId}?planned=${p.id}`))} />
          ))}
        </Section>
      ) : (
        <Notice icon="target" title="Train to a plan" body="Four weeks built around your goal, days and equipment, with every load worked out for you.">
          <Btn title="Build my plan" small onPress={() => router.push('/plan/new')} />
        </Notice>
      )}

      <Section title="Start something else">
        <Row icon="plus" title="Empty workout" detail="Add exercises as you go" onPress={() => void start(() => useStore.getState().startWorkout('Workout'))} />
        <Row icon="target" title="Build a workout for today" detail="Pick a body part, equipment and time" onPress={() => router.push('/builder')} />
      </Section>

      <Section title="Your workouts" action="New" onAction={() => router.push('/template/new')}>
        {templates.map((t) => (
          <Row key={t.id} title={t.name} detail={t.exercise_names ?? 'No exercises yet'} detailLines={1} onPress={() => router.push(`/template/${t.id}`)} value={String(t.exercise_count)} unit={t.exercise_count === 1 ? 'exercise' : 'exercises'} />
        ))}
        {templates.length === 0 ? <Row icon="plus" title="Create a workout" detail="Choose exercises, sets and rep targets" onPress={() => router.push('/template/new')} /> : null}
      </Section>

      <Section title="Ready-made programmes" note={program ? 'Starting one replaces your current plan. Everything you have logged stays.' : undefined}>
        <Row icon="list" title="See all six" detail={`Beginner and intermediate, ${plural(3, 'day')} to 6 days a week`} onPress={() => router.push('/programmes')} />
      </Section>
    </Screen>
  );
}
