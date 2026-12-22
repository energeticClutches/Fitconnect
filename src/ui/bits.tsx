/** Product pieces shared by several screens. */
import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Icon, Tap, Txt, radius, space, useStyles } from '../design';
import type { ColorName, IconName, Palette } from '../design';
import type { WeekDay } from '../core/streak';
import { DAYS_LONG, dateText } from '../utils/format';
import type { Recommendation, ProgressionAction } from '../core/progression';

const MUSCLE_CODES: Record<string, string> = {
  Chest: 'CH', 'Upper Back': 'UB', 'Lower Back': 'LB', Lats: 'LA', Traps: 'TR', Shoulders: 'SH', 'Rear Delts': 'RD', Quads: 'QU',
  Hamstrings: 'HA', Glutes: 'GL', Calves: 'CA', Biceps: 'BI', Triceps: 'TC', Forearms: 'FO', Core: 'CO', Obliques: 'OB', 'Full Body': 'FB', 'Hip Flexors': 'HF',
};

/** Two-letter muscle plate: identifies an exercise at a glance without a stock photo. */
export function MuscleTile({ muscle }: { muscle: string }) {
  const s = useStyles(sheet);
  return (
    <View style={s.tile} accessible={false}>
      <Txt v="figure" c="textMuted">{MUSCLE_CODES[muscle] ?? muscle.slice(0, 2).toUpperCase()}</Txt>
    </View>
  );
}

export function Avatar({ uri, name, size = 44 }: { uri: string | null; name: string; size?: number }) {
  const s = useStyles(sheet);
  const box = { width: size, height: size, borderRadius: radius.md };
  // Earlier versions stored built-in avatars as "preset:n"; those fall back to the initial.
  if (uri && !uri.startsWith('preset')) return <Image source={{ uri }} style={box} contentFit="cover" accessibilityLabel={`Photo of ${name}`} />;
  return (
    <View style={[s.avatar, box]} accessible={false}>
      <Txt v={size > 60 ? 'title' : 'figure'} c="primary">{(name.trim()[0] ?? 'F').toUpperCase()}</Txt>
    </View>
  );
}

/** This week, Monday to Sunday. Shape carries the state as well as colour. */
export function WeekStrip({ week, onPick }: { week: WeekDay[]; onPick?: (d: WeekDay) => void }) {
  const s = useStyles(sheet);
  const WORD = { done: 'trained', today: 'training day, today', missed: 'missed', rest: 'rest day', upcoming: 'training day' };
  return (
    <View style={s.week}>
      {week.map((d) => (
        <View key={d.date} style={s.fill}>
          <Tap onPress={onPick ? () => onPick(d) : undefined} disabled={!onPick} style={s.day} label={`${DAYS_LONG[d.dayOfWeek]}, ${WORD[d.status]}`}>
            <Txt v="caption" c="textMuted">{DAYS_LONG[d.dayOfWeek][0]}</Txt>
            <View style={[s.mark, s[d.status]]}>
              {d.status === 'done' ? <Icon name="check" size={18} color="onSuccess" /> : null}
              {d.status === 'missed' ? <Icon name="close" size={14} color="danger" /> : null}
              {d.status === 'today' ? <Txt v="figure" c="onTarget">{Number(d.date.slice(8))}</Txt> : null}
              {d.status === 'upcoming' ? <Txt v="figure" c="text">{Number(d.date.slice(8))}</Txt> : null}
              {d.status === 'rest' ? <Txt v="figure" c="textFaint">{Number(d.date.slice(8))}</Txt> : null}
            </View>
          </Tap>
        </View>
      ))}
    </View>
  );
}

const ACTION: Record<ProgressionAction, { word: string; icon: IconName; color: ColorName }> = {
  increase: { word: 'Go up', icon: 'up', color: 'success' },
  repeat: { word: 'Repeat', icon: 'swap', color: 'textMuted' },
  hold: { word: 'Hold', icon: 'minus', color: 'warning' },
  deload: { word: 'Deload', icon: 'down', color: 'warning' },
  resume: { word: 'Back up', icon: 'up', color: 'primary' },
  ease_in: { word: 'Ease in', icon: 'down', color: 'primary' },
  baseline: { word: 'First time', icon: 'target', color: 'textMuted' },
};

export function ActionTag({ rec }: { rec: Recommendation }) {
  const s = useStyles(sheet);
  const a = ACTION[rec.action];
  return (
    <View style={s.tag}>
      <Icon name={a.icon} size={14} color={a.color} />
      <Txt v="smallStrong" c={a.color}>{a.word}</Txt>
      {rec.plateau && rec.action !== 'deload' ? <Txt v="smallStrong" c="warning">, plateau</Txt> : null}
    </View>
  );
}

export const recordDate = (iso: string) => dateText(iso, { weekday: false });

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  tile: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: c.sunken, alignItems: 'center' as const, justifyContent: 'center' as const },
  avatar: { backgroundColor: c.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const },
  week: { flexDirection: 'row' as const, gap: space.xxs },
  day: { alignItems: 'center' as const, gap: space.xxs, paddingVertical: space.xxs },
  mark: { height: 40, alignSelf: 'stretch' as const, maxWidth: 56, borderRadius: radius.sm, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: 'transparent' },
  done: { backgroundColor: c.successFill },
  today: { backgroundColor: c.target },
  missed: { borderColor: c.danger, borderStyle: 'dashed' as const },
  upcoming: { borderColor: c.lineStrong },
  rest: {},
  tag: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xxs },
});
