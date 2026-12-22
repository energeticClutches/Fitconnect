import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Figures, LoadRuler, Meter, Notice, Row, Screen, Section, Tap, Txt, confirm, space, toast } from '../../design';
import { useStore } from '../../core/store';
import { estimateMinutes } from '../../core/programPlan';
import { isLowerBody } from '../../core/progression';
import { scheduleOf, weekLine } from '../../core/streak';
import { readScheduleExceptions } from '../../data/profile';
import { nutritionTargets, sumMacros } from '../../core/nutrition';
import { primaryMuscleOf } from '../../database/catalog';
import { mealsBetween } from '../../data/nutrition';
import { extendPlan, movePlannedSession, restorePlannedSession, skipPlannedSession } from '../../data/programs';
import { recentRecords, weeklyTotals } from '../../data/analytics';
import { syncReminders } from '../../data/reminders';
import { readToday } from '../../data/today';
import type { Lift, TodayState } from '../../data/today';
import { parseLocalDateStr, todayLocalStr } from '../../utils/dateUtils';
import { DAYS_LONG, MONTHS, clock, compact, durationText, grouped, plural, relativeDay, unitLabel, weightIn, weightText } from '../../utils/format';
import { Avatar, WeekStrip } from '../../ui/bits';
import { LiftRow } from '../../ui/LiftRow';
import { useProfile } from '../../ui/hooks';
import { useStartWorkout } from '../../ui/start';
import { mutate, useQuery } from '../../ui/useQuery';

export default function Today() {
  const router = useRouter();
  const { user, unit, settings, preferences } = useProfile();
  const stats = useStore((s) => s.latestStats);
  const today = todayLocalStr();
  const date = parseLocalDateStr(today);
  const key = `${today}${unit}${settings.upperStep}${settings.lowerStep}${user.scheduledWorkoutDays}`;

  const { state, done } = useQuery(() => readToday(user.id, settings), key);
  const streak = useQuery(() => useStore.getState().getStreakData(user.scheduledWorkoutDays), key);
  const exceptions = useQuery(readScheduleExceptions, key);
  const week = useQuery(() => weeklyTotals(user.id, 1)[0], key);
  const records = useQuery(() => recentRecords(user.id, 3), key);
  const steps = useQuery(() => useStore.getState().getDailyStepMetrics(), key);
  const eaten = useQuery(() => sumMacros(mealsBetween(today, today).filter((m) => m.eaten)), key);

  const scheduled = scheduleOf(user.scheduledWorkoutDays, exceptions);
  const targets = stats && nutritionTargets({ age: stats.age, weightKg: stats.weight, heightCm: stats.height, trainingDays: user.scheduledWorkoutDays.length, goal: user.goal, sex: preferences.sex });
  const protein = preferences.proteinTarget ?? targets?.protein ?? 0;

  return (
    <Screen over={`${DAYS_LONG[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`} title="Today"
      actions={<Tap onPress={() => router.navigate('/profile')} label="Profile"><Avatar uri={user.avatarUri} name={user.username} /></Tap>}>
      <LiveSession />
      <Abandoned />

      {streak ? (
        <View style={{ gap: space.xs }}>
          <WeekStrip week={streak.week} onPick={() => router.push('/calendar')} />
          <Txt v="small" c="textMuted">
            {streak.current > 0 ? <Txt v="smallStrong">{streak.current}-day streak. </Txt> : null}
            {weekLine(streak, today, scheduled)}
          </Txt>
        </View>
      ) : null}

      {done.length ? (
        <Section title="Done today">
          {done.map((d) => (
            <Row key={d.id} icon="check" title={d.name} detail={durationText(d.duration_seconds)} value={compact(weightIn(d.volume, unit))} unit={`${unitLabel(unit)} volume`} onPress={() => router.push(`/history/${d.id}`)} />
          ))}
        </Section>
      ) : null}

      <Session state={state} unit={unit} settings={settings} />

      {week.sessions > 0 ? (
        <Section title="This week" action="Progress" onAction={() => router.navigate('/progress')}>
          <Figures items={[
            { label: 'workouts', value: String(week.sessions), unit: streak ? `of ${streak.target}` : undefined },
            { label: 'volume', value: compact(weightIn(week.volumeKg, unit)), unit: unitLabel(unit) },
            { label: 'training time', value: String(Math.round(week.seconds / 60)), unit: 'min' },
          ]} />
        </Section>
      ) : null}

      <Section title="Rest of the day">
        <Tap onPress={() => router.push('/steps')} label={`Steps, ${grouped(steps.steps)} of ${grouped(steps.daily_step_goal)}`}>
          <Block>
            <Line name="Steps" value={`${grouped(steps.steps)} of ${grouped(steps.daily_step_goal)}`} />
            <Meter value={steps.steps / steps.daily_step_goal} color={steps.steps >= steps.daily_step_goal ? 'successFill' : 'primary'} />
          </Block>
        </Tap>
        <Tap onPress={() => router.navigate('/fuel')} label={`Protein eaten, ${Math.round(eaten.protein)} of ${protein} grams`}>
          <Block>
            <Line name="Protein eaten" value={`${Math.round(eaten.protein)} of ${protein} g`} />
            <Meter value={protein ? eaten.protein / protein : 0} color={eaten.protein >= protein ? 'successFill' : 'primary'} />
          </Block>
        </Tap>
      </Section>

      {records.length ? (
        <Section title="Latest records" action="All records" onAction={() => router.push('/records')}>
          {records.map((r) => (
            <Row key={r.id} icon="record" title={r.name} detail={relativeDay(r.achieved_at)}
              value={r.weight > 0 ? weightText(r.weight, unit) : String(r.reps)} unit={r.weight > 0 ? `${unitLabel(unit)} × ${r.reps}` : 'reps'} onPress={() => router.push(`/exercises/${r.exercise_id}`)} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

const Line = ({ name, value }: { name: string; value: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    <Txt v="bodyStrong">{name}</Txt>
    <Txt v="small" c="textMuted">{value}</Txt>
  </View>
);

/** Its own component so the ticking clock repaints one line, not the page. */
function LiveSession() {
  const router = useRouter();
  const session = useStore((s) => s.activeSession);
  const elapsed = useStore((s) => s.elapsedSeconds);
  if (!session) return null;
  const ticked = session.exercises.reduce((n, e) => n + e.sets.filter((x) => x.isCompleted).length, 0);
  return (
    <Notice icon="timer" tone="target" title={`${session.name} is running`} body={`${clock(elapsed)} so far, ${plural(ticked, 'set')} logged`}>
      <Btn title="Resume workout" small onPress={() => router.push('/workout')} />
    </Notice>
  );
}

function Abandoned() {
  const notice = useStore((s) => s.abandonedSessionNotice);
  const dismiss = useStore((s) => s.dismissAbandonedSessionNotice);
  if (!notice) return null;
  return (
    <Notice title={`${notice.name} was closed`} onDismiss={dismiss}
      body={notice.outcome === 'save' ? 'It had no activity for 3 hours, so it was saved up to your last logged set.' : 'It had no activity for 3 hours and no sets were logged, so nothing was saved.'} />
  );
}

/** The lift the session is built around: the first with a load to show, else nothing. */
const leadLift = (lifts: Lift[]) => lifts.find((l) => l.rec.change > 0 && l.rec.weightKg) ?? lifts.find((l) => l.rec.weightKg);

function Session({ state, unit, settings }: { state: TodayState; unit: string; settings: { upperStep: number; lowerStep: number } }) {
  const router = useRouter();
  const start = useStartWorkout();
  const today = todayLocalStr();

  if (state.kind === 'none') {
    return (
      <Notice icon="target" title="You have no plan yet" body="Answer four questions and get four weeks of training, scheduled on your days, with a weight suggested for every lift.">
        <Btn title="Build my plan" small onPress={() => router.push('/plan/new')} />
        <Btn title="Pick a workout" small kind="plain" onPress={() => router.navigate('/train')} />
      </Notice>
    );
  }
  if (state.kind === 'finished') {
    return (
      <Notice icon="record" tone="success" title={`${state.program.name} is complete`} body="Carry on for four more weeks with the same days, or build something new.">
        <Btn title="Four more weeks" small onPress={() => { mutate(() => extendPlan(state.program)); void syncReminders(); }} />
        <Btn title="New plan" small kind="plain" onPress={() => router.push('/plan/new')} />
      </Notice>
    );
  }

  const { session, lifts, program } = state;
  const lead = leadLift(lifts);
  const begin = () => start(() => useStore.getState().startWorkout(session.name, session.templateId, session.id));
  const title = { session: 'Up next', missed: `Missed ${relativeDay(session.date).toLowerCase() === 'yesterday' ? 'yesterday' : `on ${DAYS_LONG[parseLocalDateStr(session.date).getDay()]}`}`, rest: `Next: ${relativeDay(session.date)}` }[state.kind];

  const skip = async () => {
    if (!(await confirm({ title: `Skip ${session.name}?`, body: 'It stays in your plan marked as skipped. The rest of the plan does not move.', confirm: 'Skip it', cancel: 'Keep it' }))) return;
    mutate(() => skipPlannedSession(session.id));
    void syncReminders();
    toast(`${session.name} skipped.`, 'Undo', () => { mutate(() => restorePlannedSession(session.id)); void syncReminders(); });
  };
  const tomorrow = () => {
    const from = session.date;
    const d = parseLocalDateStr(today);
    d.setDate(d.getDate() + 1);
    const to = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    mutate(() => movePlannedSession(session.id, to));
    void syncReminders();
    toast(`${session.name} moved to tomorrow.`, from >= today ? 'Undo' : undefined, () => { mutate(() => movePlannedSession(session.id, from)); void syncReminders(); });
  };

  return (
    <Section title={title} action="Plan" onAction={() => router.push('/plan')}>
      <Block>
        <View style={{ gap: 2 }}>
          <Txt v="title">{session.name}</Txt>
          <Txt v="small" c="textMuted">Week {session.week} of {program.weeks}, {plural(session.exercises, 'exercise')}, about {estimateMinutes(lifts)} minutes</Txt>
        </View>
        {lead ? (
          <View style={{ gap: space.xs }}>
            <LoadRuler unit={unitLabel(unit)} step={isLowerBody(primaryMuscleOf(lead.category)) ? settings.lowerStep : settings.upperStep}
              todayLabel={state.kind === 'rest' ? 'Next' : 'Today'}
              today={weightIn(lead.rec.weightKg!, unit)} last={lead.rec.previousWeightKg ? weightIn(lead.rec.previousWeightKg, unit) : null} best={lead.bestKg ? weightIn(lead.bestKg, unit) : null} />
            <Txt v="small"><Txt v="smallStrong">{lead.name}. </Txt>{lead.rec.reason}</Txt>
          </View>
        ) : (
          <Txt v="small" c="textMuted">First time through, so there is no weight to suggest yet. Choose loads that leave two or three reps in reserve; next time you will have a target.</Txt>
        )}
        <Btn title={state.kind === 'session' ? 'Start workout' : state.kind === 'missed' ? 'Do it today' : 'Train it today'} icon="play" kind={state.kind === 'rest' ? 'plain' : 'primary'} onPress={begin} />
        {state.kind !== 'rest' ? (
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            <Btn title="Move to tomorrow" kind="quiet" small style={{ flex: 1 }} onPress={tomorrow} />
            <Btn title="Skip" kind="quiet" small style={{ flex: 1 }} onPress={() => void skip()} />
          </View>
        ) : null}
      </Block>
      {lifts.map((l) => <LiftRow key={l.exerciseId} lift={l} unit={unit} onPress={() => router.push(`/exercises/${l.exerciseId}`)} />)}
    </Section>
  );
}
