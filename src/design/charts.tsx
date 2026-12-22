/**
 * Charts share one behaviour: each states its latest value in text, and touching or
 * dragging across it reads out any other point. One series and one axis each.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { buildChartGeometry } from '../core/chartScale';
import { rulerScale } from '../core/rulerScale';
import { Txt } from './primitives';
import { useStyles, useTheme } from './theme';
import { radius, space } from './tokens';
import type { ColorName, Palette } from './tokens';

export interface Datum {
  label: string;
  value: number;
}

const useWidth = (): [number, (e: LayoutChangeEvent) => void] => {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
};

function useScrub(count: number, indexAt: (x: number) => number) {
  const [picked, setPicked] = useState<number | null>(null);
  const move = (e: GestureResponderEvent) => setPicked(Math.max(0, Math.min(count - 1, indexAt(e.nativeEvent.locationX))));
  return {
    picked: picked !== null && picked < count ? picked : null,
    handlers: {
      onStartShouldSetResponder: () => true,
      // Lets the page take over for a vertical scroll.
      onResponderTerminationRequest: () => true,
      onResponderGrant: move,
      onResponderMove: move,
    },
  };
}

interface ChartProps {
  data: Datum[];
  format: (v: number) => string;
  unit?: string;
  height?: number;
  /** What is plotted, for screen readers: "Estimated one-rep max". */
  name: string;
}

function Readout({ datum, format, unit, extra }: { datum: Datum; format: (v: number) => string; unit?: string; extra?: string }) {
  const s = useStyles(sheet);
  return (
    <View style={s.readout}>
      <Txt v="figureLg">{format(datum.value)}</Txt>
      {unit ? <Txt v="small" c="textMuted">{unit}</Txt> : null}
      <Txt v="small" c="textMuted" style={s.readoutLabel} numberOfLines={1}>{[datum.label, extra].filter(Boolean).join(', ')}</Txt>
    </View>
  );
}

export function LineChart({ data, format, unit, height = 150, name }: ChartProps) {
  const s = useStyles(sheet);
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const plot = Math.max(0, width - 44);
  const geo = plot > 0 ? buildChartGeometry(data.map((d) => d.value), data.map((d) => d.label), { width: plot, height, padding: 10 }) : null;
  const { picked, handlers } = useScrub(data.length, (x) => Math.round(((x - 10) / Math.max(1, plot - 20)) * (data.length - 1)));
  if (data.length === 0) return null;
  const active = picked ?? data.length - 1;
  const p = geo?.points[active];

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={`${name}. ${data.length} ${data.length === 1 ? 'point' : 'points'}, from ${format(data[0].value)} to ${format(data[data.length - 1].value)} ${unit ?? ''}`}>
      <Readout datum={data[active]} format={format} unit={unit} />
      {geo && p ? (
        <View style={s.plotRow}>
          <View {...handlers} style={{ width: plot, height }}>
            <Svg width={plot} height={height} pointerEvents="none">
              {geo.min !== geo.max ? [geo.min, geo.max].map((v) => {
                const y = geo.points.find((q) => q.value === v)!.y;
                return <Line key={v} x1={0} x2={plot} y1={y} y2={y} stroke={c.line} strokeWidth={1} />;
              }) : null}
              {picked !== null ? <Line x1={p.x} x2={p.x} y1={0} y2={height} stroke={c.lineStrong} strokeWidth={1} /> : null}
              <Path d={geo.linePath} stroke={c.primary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={p.x} cy={p.y} r={5} fill={c.primary} stroke={c.surface} strokeWidth={2} />
            </Svg>
          </View>
          <View style={[s.axis, { height }]}>
            {(geo.min === geo.max ? [geo.min] : [geo.min, geo.max]).map((v) => (
              <Txt key={v} v="caption" c="textMuted" style={[s.axisLabel, { top: geo.points.find((q) => q.value === v)!.y - 9 }]}>{format(v)}</Txt>
            ))}
          </View>
        </View>
      ) : <View style={{ height }} />}
      <Ends data={data} />
    </View>
  );
}

function Ends({ data }: { data: Datum[] }) {
  const s = useStyles(sheet);
  if (data.length < 2) return null;
  return (
    <View style={s.ends}>
      <Txt v="caption" c="textMuted">{data[0].label}</Txt>
      <Txt v="caption" c="textMuted">{data[data.length - 1].label}</Txt>
    </View>
  );
}

export function BarChart({ data, format, unit, height = 130, name, goal, goalLabel }: ChartProps & { goal?: number; goalLabel?: string }) {
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const slot = data.length ? width / data.length : 0;
  const { picked, handlers } = useScrub(data.length, (x) => Math.floor(x / Math.max(1, slot)));
  if (data.length === 0) return null;
  const active = picked ?? data.length - 1;
  const top = Math.max(...data.map((d) => d.value), goal ?? 0, 1);
  const bar = Math.min(28, Math.max(2, slot - Math.max(2, slot * 0.3)));

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={`${name}. ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`}>
      <Readout datum={data[active]} format={format} unit={unit} extra={goal ? goalLabel : undefined} />
      <View {...handlers} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height} pointerEvents="none">
            {data.map((d, i) => {
              const h = d.value > 0 ? Math.max(3, (d.value / top) * (height - 8)) : 0;
              const x = i * slot + (slot - bar) / 2;
              const r = Math.min(3, bar / 2, h);
              return h > 0 ? (
                <Path key={i} fill={i === active ? c.primary : c.heat[2]}
                  d={`M${x},${height - 1}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />
              ) : null;
            })}
            <Line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={c.lineStrong} strokeWidth={1} />
            {goal ? <Line x1={0} x2={width} y1={height - (goal / top) * (height - 8)} y2={height - (goal / top) * (height - 8)} stroke={c.target} strokeWidth={1.5} strokeDasharray="5 4" /> : null}
          </Svg>
        ) : null}
      </View>
      <Ends data={data} />
    </View>
  );
}

/** Straight progress bar. `pace` marks where an even pace would be. */
export function Meter({ value, color = 'primary', pace, label }: { value: number; color?: ColorName; pace?: number; label?: string }) {
  const s = useStyles(sheet);
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={s.meter} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={[s.meterFill, { width: `${pct}%`, backgroundColor: c[color] }]} />
      {pace !== undefined ? <View style={[s.pace, { left: `${Math.min(99, pace * 100)}%` }]} /> : null}
    </View>
  );
}

/** Horizontal magnitude bars with the figure written out, for ranked lists such as muscles. */
export function BarList({ items, format, unit }: { items: Datum[]; format: (v: number) => string; unit?: string }) {
  const s = useStyles(sheet);
  const top = Math.max(...items.map((i) => i.value), 1);
  return (
    <View style={s.barList}>
      {items.map((it) => (
        <View key={it.label} style={s.barRow} accessible accessibilityLabel={`${it.label} ${format(it.value)} ${unit ?? ''}`}>
          <Txt v="small" style={s.barName} numberOfLines={1}>{it.label}</Txt>
          <View style={s.fill}><Meter value={it.value / top} /></View>
          <Txt v="smallStrong" style={s.barValue}>{format(it.value)}{unit ? ` ${unit}` : ''}</Txt>
        </View>
      ))}
    </View>
  );
}

export interface RulerProps {
  /** All in the user's unit. */
  today: number;
  last?: number | null;
  best?: number | null;
  step: number;
  unit: string;
  todayLabel?: string;
}

/**
 * FitConnect's own instrument: today's load on the same scale as last time and the
 * record, so a suggestion is seen as a distance rather than read as a number.
 */
export function LoadRuler({ today, last, best, step, unit, todayLabel = 'Today' }: RulerProps) {
  const s = useStyles(sheet);
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const marks = [today, last, best].filter((v): v is number => typeof v === 'number' && v > 0);
  const scale = rulerScale(marks, step);
  const x = (v: number) => scale.at(v) * width;
  const merged = last && best && Math.abs(last - best) < step / 4;
  const say = [`${todayLabel} ${today} ${unit}`, last ? `last time ${last}` : '', best ? `record ${best}` : ''].filter(Boolean).join(', ');

  return (
    <View onLayout={onLayout} style={s.ruler} accessible accessibilityLabel={say}>
      {width > 0 ? (
        <>
          <Svg width={width} height={74}>
            <G>
              {scale.ticks.map((t) => (
                <Line key={t.value} x1={x(t.value)} x2={x(t.value)} y1={t.major ? 30 : 36} y2={46} stroke={t.major ? c.lineStrong : c.line} strokeWidth={1.25} />
              ))}
            </G>
            <Line x1={0} x2={width} y1={46} y2={46} stroke={c.lineStrong} strokeWidth={1.25} />
            {last ? <Rect x={x(last) - 1.5} y={30} width={3} height={24} fill={c.textMuted} /> : null}
            {best ? <Rect x={x(best) - 1.5} y={30} width={3} height={24} fill={c.primary} /> : null}
            <Path d={`M${x(today) - 7},24h14v12l-7,9l-7,-9z`} fill={c.target} />
          </Svg>
          <View style={[s.rulerTop, { left: Math.max(0, Math.min(width - 120, x(today) - 60)) }]}>
            <Txt v="smallStrong" c="targetText" center numberOfLines={1}>{todayLabel} {today}</Txt>
          </View>
          {last && !merged ? <View style={[s.rulerLast, { right: width - x(last) - 4 }]}><Txt v="caption" c="textMuted">Last {last}</Txt></View> : null}
          {best ? <View style={[s.rulerBest, { left: merged ? Math.max(0, x(best) - 60) : x(best) - 4, width: 120 }]}><Txt v="caption" c="primary" center={!!merged}>{merged ? 'Last and best' : 'Best'} {best}</Txt></View> : null}
        </>
      ) : null}
    </View>
  );
}

/** A year or a quarter of days, one column per week, Monday at the top. */
export function Heatmap({ days, onPick, picked }: { days: { date: string; level: number; missed?: boolean; muted?: boolean }[]; onPick?: (date: string) => void; picked?: string | null }) {
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const weeks = Math.ceil(days.length / 7);
  const gap = 3;
  const cell = Math.min(26, Math.max(4, (width - gap * (weeks - 1)) / Math.max(1, weeks)));
  const pitch = cell + gap;
  const pick = (e: GestureResponderEvent) => {
    const day = days[Math.floor(e.nativeEvent.locationX / pitch) * 7 + Math.min(6, Math.floor(e.nativeEvent.locationY / pitch))];
    if (day && !day.muted) onPick?.(day.date);
  };
  return (
    <View onLayout={onLayout} style={{ height: width ? pitch * 7 - gap : 120 }} onStartShouldSetResponder={() => !!onPick} onResponderRelease={pick}
      accessible accessibilityLabel={`Training calendar. ${days.filter((d) => d.level > 0).length} days trained`}>
      {width > 0 ? (
        <Svg width={width} height={pitch * 7} pointerEvents="none">
          {days.map((d, i) => d.muted ? null : (
            <Rect key={d.date} x={Math.floor(i / 7) * pitch + 0.5} y={(i % 7) * pitch + 0.5} width={cell - 1} height={cell - 1} rx={Math.min(3, cell / 4)}
              fill={d.missed ? 'none' : c.heat[d.level]} stroke={picked === d.date ? c.text : d.missed ? c.danger : 'none'} strokeWidth={picked === d.date ? 1.75 : 1} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  readout: { flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.xxs + 2, marginBottom: space.xs },
  readoutLabel: { flex: 1, textAlign: 'right' as const },
  plotRow: { flexDirection: 'row' as const },
  axis: { width: 44 },
  axisLabel: { position: 'absolute' as const, right: 0 },
  ends: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, marginTop: space.xxs },
  meter: { height: 8, borderRadius: 2, backgroundColor: c.heat[0], overflow: 'hidden' as const },
  meterFill: { height: 8, borderRadius: 2 },
  pace: { position: 'absolute' as const, top: 0, bottom: 0, width: 2, backgroundColor: c.text },
  barList: { gap: space.sm },
  barRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  barName: { width: 92 },
  barValue: { minWidth: 62, textAlign: 'right' as const, fontVariant: ['tabular-nums' as const] },
  ruler: { height: 74, borderRadius: radius.sm },
  rulerTop: { position: 'absolute' as const, top: 0, width: 120 },
  rulerLast: { position: 'absolute' as const, top: 54 },
  rulerBest: { position: 'absolute' as const, top: 54 },
});
