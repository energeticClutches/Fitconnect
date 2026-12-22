import React, { useState } from 'react';
import { View } from 'react-native';
import { Heatmap, Segmented, Txt, space, useTheme } from '../design';
import { useStore } from '../core/store';
import { mondayOf } from '../data/analytics';
import { addDaysToDateStr, todayLocalStr } from '../utils/dateUtils';
import { dateText, durationText, plural } from '../utils/format';
import type { CalendarDay } from '../core/calendarLogic';
import { useProfile } from './hooks';
import { useQuery } from './useQuery';

/** Session length decides the shade: it is logged for every workout, unlike the effort rating. */
const levelOf = (seconds: number) => (seconds <= 0 ? 1 : seconds < 1800 ? 1 : seconds < 2700 ? 2 : seconds < 3900 ? 3 : 4);

export function TrainingMap() {
  const { c } = useTheme();
  const { user } = useProfile();
  const today = todayLocalStr();
  const [weeks, setWeeks] = useState<13 | 52>(13);
  const [picked, setPicked] = useState<string | null>(null);
  const start = addDaysToDateStr(mondayOf(today), -7 * (weeks - 1));
  const end = addDaysToDateStr(mondayOf(today), 6);
  const grid = useQuery(() => (useStore.getState().getAdvancedCalendarData(start, end, user.scheduledWorkoutDays)?.calendarGrid ?? []) as CalendarDay[], `${start}${end}${user.scheduledWorkoutDays}`);

  const trained = grid.filter((d) => d.status === 'completed' || d.status === 'makeup');
  const day = grid.find((d) => d.date === picked);
  const text = !day ? `${plural(trained.length, 'day')} trained in ${weeks === 13 ? '13 weeks' : 'a year'}. Tap a day for details.`
    : trained.includes(day) ? `${dateText(day.date)}: ${day.workoutName}${day.durationSeconds ? `, ${durationText(day.durationSeconds)}` : ''}`
      : day.date > today ? `${dateText(day.date)}: still to come` : day.status === 'missed' ? `${dateText(day.date)}: missed` : `${dateText(day.date)}: rest day`;

  return (
    <View style={{ gap: space.sm }}>
      <Segmented label="Period" value={weeks} onChange={(w) => { setWeeks(w); setPicked(null); }} options={[{ value: 13, label: '90 days' }, { value: 52, label: 'Year' }]} />
      <Heatmap picked={picked} onPick={setPicked} days={grid.map((d) => ({ date: d.date, level: trained.includes(d) ? levelOf(d.durationSeconds) : 0, missed: d.status === 'missed', muted: d.date > today }))} />
      <Txt v="small" accessibilityLiveRegion="polite">{text}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxs }}>
        <Txt v="caption" c="textMuted">Shorter</Txt>
        {c.heat.slice(1).map((h) => <View key={h} style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: h }} />)}
        <Txt v="caption" c="textMuted">Longer session</Txt>
        <View style={{ width: 12, height: 12, borderRadius: 2, borderWidth: 1, borderColor: c.danger, marginLeft: space.sm }} />
        <Txt v="caption" c="textMuted">Missed</Txt>
      </View>
    </View>
  );
}
