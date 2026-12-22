import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Empty, Figures, IconBtn, Row, Screen, Section, Tap, Txt, radius, space, useStyles } from '../design';
import type { Palette } from '../design';
import { useStore } from '../core/store';
import { scheduleOf } from '../core/streak';
import { readScheduleExceptions } from '../data/profile';
import type { CalendarDay } from '../core/calendarLogic';
import { getDatabase } from '../database/database';
import { activeProgram, plannedSessions } from '../data/programs';
import { todayLocalStr } from '../utils/dateUtils';
import { MONTHS, dateText, durationText, relativeDay } from '../utils/format';
import { useProfile } from '../ui/hooks';
import { useQuery } from '../ui/useQuery';

const two = (n: number) => String(n).padStart(2, '0');

export default function Calendar() {
  const s = useStyles(sheet);
  const router = useRouter();
  const { user } = useProfile();
  const today = todayLocalStr();
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [month, setMonth] = useState(Number(today.slice(5, 7)));
  const [picked, setPicked] = useState(today);

  const first = `${year}-${two(month)}-01`;
  const last = `${year}-${two(month)}-${two(new Date(year, month, 0).getDate())}`;
  const grid = useQuery(() => (useStore.getState().getAdvancedCalendarData(first, last, user.scheduledWorkoutDays)?.calendarGrid ?? []) as CalendarDay[], `${first}${user.scheduledWorkoutDays}`);
  const planned = useQuery(() => { const p = activeProgram(user.id); return p ? plannedSessions(p.id, first, last) : []; }, first);
  const sessions = useQuery(() => getDatabase().getAllSync<{ id: number; name: string; duration_seconds: number }>(
    "SELECT id, name, duration_seconds FROM WorkoutSession WHERE user_id = ? AND date(completed_at, 'localtime') = ? ORDER BY completed_at;", [user.id, picked]), picked);
  const streak = useQuery(() => useStore.getState().getStreakData(user.scheduledWorkoutDays), `${user.scheduledWorkoutDays}`);

  const exceptions = useQuery(readScheduleExceptions);
  const scheduled = scheduleOf(user.scheduledWorkoutDays, exceptions);

  const step = (by: number) => {
    const d = new Date(year, month - 1 + by, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    const key = `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
    setPicked(today.startsWith(key) ? today : `${key}-01`);
  };
  const inMonth = grid.filter((d) => !d.isMuted);
  const trained = (d: CalendarDay) => d.status === 'completed' || d.status === 'makeup';
  const onDay = planned.filter((p) => p.date === picked && p.status !== 'done');
  const day = grid.find((d) => d.date === picked);

  return (
    <Screen back title="Calendar">
      <View style={{ gap: space.xs }}>
        <View style={s.monthRow}>
          <IconBtn name="back" label="Previous month" onPress={() => step(-1)} />
          <Txt v="heading" center style={{ flex: 1 }}>{MONTHS[month - 1]} {year}</Txt>
          <IconBtn name="next" label="Next month" onPress={() => step(1)} />
        </View>
        <View style={s.grid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <View key={i} style={s.cell}><Txt v="caption" c="textMuted" center>{d}</Txt></View>)}
          {grid.map((d) => {
            const plan = planned.some((p) => p.date === d.date && p.status === 'planned') || (d.date >= today && !d.isMuted && scheduled(d.date));
            const done = trained(d);
            return (
              <View key={d.date} style={s.cell}>
                {d.isMuted ? <View style={s.day} /> : (
                  <Tap onPress={() => setPicked(d.date)} state={{ selected: picked === d.date }} label={`${dateText(d.date)}, ${done ? 'trained' : d.status === 'missed' ? 'missed' : plan ? 'planned' : 'rest'}`}
                    style={[s.day, done && s.done, d.status === 'missed' && s.missed, plan && !done && s.planned, d.date === today && !done && s.today, picked === d.date && s.picked]}>
                    <Txt v="figure" c={done ? 'onSuccess' : d.date === today ? 'onTarget' : d.status === 'missed' ? 'danger' : plan ? 'text' : 'textFaint'}>{Number(d.date.slice(8))}</Txt>
                  </Tap>
                )}
              </View>
            );
          })}
        </View>
        <View style={s.legend}>
          {([['done', 'Trained'], ['planned', 'Planned'], ['missed', 'Missed']] as const).map(([k, t]) => <View key={k} style={s.legendItem}><View style={[s.swatch, s[k]]} /><Txt v="caption" c="textMuted">{t}</Txt></View>)}
        </View>
      </View>

      <Section title={relativeDay(picked)}>
        {sessions.map((w) => <Row key={w.id} icon="check" title={w.name} detail={durationText(w.duration_seconds)} onPress={() => router.push(`/history/${w.id}`)} />)}
        {onDay.map((p) => <Row key={p.id} icon={p.status === 'missed' ? 'close' : 'today'} title={p.name} detail={p.status === 'missed' ? 'Missed. Open the plan to move it.' : p.status === 'skipped' ? 'Skipped' : p.exerciseNames} detailLines={1} onPress={() => router.push(p.status === 'missed' ? '/plan' : `/template/${p.templateId}?planned=${p.id}`)} />)}
        {!sessions.length && !onDay.length ? <Row icon="info" title={day?.status === 'missed' ? 'Missed training day' : picked >= today && scheduled(picked) ? 'Training day' : 'Rest day'} detail={day?.status === 'missed' ? 'Nothing was logged on a day you planned to train.' : undefined} /> : null}
      </Section>

      <Section title="This month">
        <Figures items={[
          { label: 'days trained', value: String(inMonth.filter(trained).length) },
          { label: 'missed', value: String(inMonth.filter((d) => d.status === 'missed').length) },
          { label: 'day streak', value: String(streak?.current ?? 0) },
          { label: 'longest', value: String(streak?.longest ?? 0) },
        ]} />
      </Section>
      {!planned.length ? <Section><Empty icon="target" title="No sessions planned this month" body="A plan fills your training days with workouts." action="Open plan" onAction={() => router.push('/plan')} /></Section> : <Btn title="Open plan" kind="plain" onPress={() => router.push('/plan')} />}
    </Screen>
  );
}

const sheet = (c: Palette) => ({
  monthRow: { flexDirection: 'row' as const, alignItems: 'center' as const },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const },
  cell: { width: '14.2857%' as const, padding: 2 },
  day: { height: 46, borderRadius: radius.sm, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1.5, borderColor: 'transparent' },
  done: { backgroundColor: c.successFill, borderColor: c.successFill },
  missed: { borderColor: c.danger, borderStyle: 'dashed' as const, borderWidth: 1 },
  planned: { borderColor: c.lineStrong, borderWidth: 1 },
  today: { backgroundColor: c.target, borderColor: c.target },
  picked: { borderColor: c.text, borderWidth: 2, borderStyle: 'solid' as const },
  legend: { flexDirection: 'row' as const, gap: space.md, paddingTop: space.xs },
  legendItem: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xxs },
  swatch: { width: 14, height: 14, borderRadius: 3 },
});
