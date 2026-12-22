import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Block, Btn, Chip, DayPicker, Empty, Meter, Row, Screen, Section, Sheet, Txt, confirm, space, toast } from '../../design';
import { useStore } from '../../core/store';
import { activeProgram, endPlan, extendPlan, movePlannedSession, plannedSessions, restorePlannedSession, skipPlannedSession } from '../../data/programs';
import type { PlannedSession } from '../../data/programs';
import { syncReminders } from '../../data/reminders';
import { addDaysToDateStr, parseLocalDateStr, todayLocalStr } from '../../utils/dateUtils';
import { DAYS_SHORT, dateText, plural, relativeDay } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { STATUS } from '../../ui/planStatus';
import { useStartWorkout } from '../../ui/start';
import { mutate, useQuery } from '../../ui/useQuery';

export default function Plan() {
  const router = useRouter();
  const start = useStartWorkout();
  const { user } = useProfile();
  const today = todayLocalStr();
  const program = useQuery(() => activeProgram(user.id), today);
  const all = useQuery(() => (program ? plannedSessions(program.id) : []), `${today}${program?.id}`);
  const [picked, setPicked] = useState<PlannedSession | null>(null);
  const [earlier, setEarlier] = useState(false);
  const [days, setDays] = useState<number[] | null>(null);

  if (!program) {
    return <Screen back title="Plan"><Section><Empty icon="target" title="No plan running" body="Build four weeks around your goal, days and equipment, or start from a ready-made programme." action="Build my plan" onAction={() => router.replace('/plan/new')} /></Section></Screen>;
  }

  const act = (write: () => void, message: string) => { mutate(write); void syncReminders(); setPicked(null); toast(message); };
  const weeks = [...new Set(all.map((p) => p.week))];
  // A long-running plan opens on the current week, not on week one.
  const past = weeks.filter((w) => all.every((p) => p.week !== w || p.date < today));
  const hidden = past.length < weeks.length ? past.slice(0, -1) : [];
  const done = all.filter((p) => p.status === 'done').length;
  const missed = all.filter((p) => p.status === 'missed').length;
  const taken = new Set(all.filter((p) => p.status === 'planned').map((p) => p.date));
  const options = Array.from({ length: 10 }, (_, i) => addDaysToDateStr(today, i)).filter((d) => !taken.has(d));

  const end = async () => {
    if (!(await confirm({ title: `End ${program.name}?`, body: 'Its remaining sessions are removed from your calendar. Everything you have logged stays.', confirm: 'End plan', danger: true }))) return;
    act(() => endPlan(user.id), 'Plan ended.');
  };

  return (
    <Screen back title={program.name} over={`${program.goal}, ${plural(program.weekdays.length, 'day')} a week`}>
      <Section>
        <Block>
          <Txt v="small" c="textMuted">{done} of {all.length} sessions done{missed ? `, ${missed} missed` : ''}. Ends {dateText(program.endDate)}.</Txt>
          <Meter value={done / all.length} label="Plan progress" />
        </Block>
        <Row icon="today" title="Training days" detail={program.weekdays.map((d) => DAYS_SHORT[d]).join(', ')} onPress={() => setDays(program.weekdays)} />
      </Section>

      {hidden.length ? <Btn title={earlier ? 'Hide earlier weeks' : `Show ${plural(hidden.length, 'earlier week')}`} icon={earlier ? 'up' : 'down'} kind="quiet" onPress={() => setEarlier(!earlier)} /> : null}
      {weeks.filter((w) => earlier || !hidden.includes(w)).map((w) => (
        <Section key={w} title={`Week ${w}`}>
          {all.filter((p) => p.week === w).map((p) => (
            <Row key={p.id} icon={STATUS[p.status].icon} title={p.name} detail={`${relativeDay(p.date)}${p.status === 'planned' ? '' : `, ${STATUS[p.status].word.toLowerCase()}`}`} detailColor={p.status === 'missed' ? 'danger' : 'textMuted'}
              onPress={() => (p.sessionId ? router.push(`/history/${p.sessionId}`) : setPicked(p))} />
          ))}
        </Section>
      ))}

      <Section>
        <Row icon="plus" title="Add four more weeks" detail="Same days and exercises, including any changes you made" onPress={() => act(() => extendPlan(program), 'Four weeks added.')} />
        <Row icon="swap" title="Build a different plan" onPress={() => router.push('/plan/new')} />
        <Row icon="trash" title="End this plan" danger onPress={() => void end()} />
      </Section>

      <Sheet visible={!!picked} onClose={() => setPicked(null)} title={picked?.name ?? ''}>
        {picked ? (
          <>
            <Txt c="textMuted">{relativeDay(picked.date)}. {picked.exerciseNames}.</Txt>
            {picked.status === 'skipped'
              ? <Btn title="Put it back in the plan" onPress={() => act(() => restorePlannedSession(picked.id), `${picked.name} is back in your plan.`)} />
              : <Btn title="Train this today" icon="play" onPress={() => { const p = picked; setPicked(null); void start(() => useStore.getState().startWorkout(p.name, p.templateId, p.id)); }} />}
            <Btn title="View or edit exercises" kind="plain" onPress={() => { const p = picked; setPicked(null); router.push(`/template/${p.templateId}?planned=${p.id}`); }} />
            {picked.status !== 'skipped' ? (
              <>
                <Txt v="bodyStrong">Move to</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                  {options.map((d) => <Chip key={d} role="radio" label={d === today ? 'Today' : `${DAYS_SHORT[parseLocalDateStr(d).getDay()]} ${Number(d.slice(8))}`} on={false} onPress={() => act(() => movePlannedSession(picked.id, d), `${picked.name} moved to ${relativeDay(d)}.`)} />)}
                </View>
                <Btn title="Skip this session" kind="danger" onPress={() => act(() => skipPlannedSession(picked.id), `${picked.name} skipped.`)} />
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>

      <Sheet visible={!!days} onClose={() => setDays(null)} title="Training days" footer={
        <Btn title="Save days" disabled={days?.length !== program.weekdays.length} onPress={() => { act(() => useStore.getState().changeTrainingDays(days!), 'Remaining sessions moved to your new days.'); setDays(null); }} />
      }>
        {days ? <DayPicker value={days} onChange={setDays} /> : null}
        <Txt v="small" c={days?.length === program.weekdays.length ? 'textMuted' : 'danger'}>This plan is built for {program.weekdays.length} days a week, so choose {program.weekdays.length}. For a different number, build a new plan.</Txt>
      </Sheet>
    </Screen>
  );
}
