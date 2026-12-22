/** The printable training report: one page a trainer can read without the app. */
import { dailyTotals, mainLifts, muscleLoads, strengthChange, weeklyTotals } from './analytics';
import { getDatabase } from '../database/database';
import { addDaysToDateStr, parseLocalDateStr, todayLocalStr } from '../utils/dateUtils';
import { MONTHS } from '../utils/format';
import { toDisplayWeight } from '../utils/unitConversion';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const day = (d: string) => { const x = parseLocalDateStr(d.slice(0, 10)); return `${x.getDate()} ${MONTHS[x.getMonth()].slice(0, 3)} ${x.getFullYear()}`; };

export const trainingReportHtml = (p: {
  userId: number; name: string; unit: string; goal: string | null; days?: number;
  records: { exercise_name: string; weight: number; reps: number; achieved_at: string }[];
}): string => {
  const days = p.days ?? 90;
  const today = todayLocalStr();
  const from = addDaysToDateStr(today, -(days - 1));
  const unit = p.unit === 'lbs' ? 'lb' : 'kg';
  const w = (kg: number) => toDisplayWeight(kg, p.unit);
  const totals = dailyTotals(p.userId, from, today);
  const sessions = totals.reduce((n, t) => n + t.sessions, 0);
  const volume = totals.reduce((n, t) => n + t.volumeKg, 0);
  const minutes = Math.round(totals.reduce((n, t) => n + t.seconds, 0) / 60);
  const weeks = weeklyTotals(p.userId, 13);
  const peak = Math.max(1, ...weeks.map((x) => x.volumeKg));
  const change = strengthChange(p.userId, 30);
  const muscles = muscleLoads(p.userId, from, today).slice(0, 10);
  const lifts = mainLifts(p.userId, from, 8).map((l) => {
    const row = getDatabase().getAllSync<any>(
      `SELECT s.completed_at AS at, MAX(es.weight * (1 + MIN(es.reps, 12) / 30.0)) AS e1rm, MAX(es.weight) AS top
         FROM ExerciseSet es JOIN WorkoutExercise we ON we.id = es.workout_exercise_id JOIN WorkoutSession s ON s.id = we.workout_session_id
        WHERE we.exercise_id = ? AND s.user_id = ? AND es.is_completed = 1 AND es.is_warmup = 0 AND date(s.completed_at, 'localtime') >= ?
        GROUP BY s.id ORDER BY s.completed_at;`, [l.id, p.userId, from]);
    return { ...l, first: row[0]?.e1rm ?? 0, last: row[row.length - 1]?.e1rm ?? 0, top: Math.max(...row.map((r) => r.top)) };
  });

  return `<!doctype html><html><head><meta charset="utf-8"><title>FitConnect training report</title><style>
  @page { margin: 16mm } * { box-sizing: border-box }
  body { font: 12px/1.45 'Sofia Sans', 'Helvetica Neue', Arial, sans-serif; color: #141a22; margin: 0 }
  h1 { font-size: 24px; margin: 0 0 2px } h2 { font-size: 14px; margin: 22px 0 6px; padding-top: 10px; border-top: 2px solid #1a45c9 }
  p { margin: 0; color: #55606e } table { width: 100%; border-collapse: collapse } tr { break-inside: avoid }
  th { text-align: left; font-weight: 600; color: #55606e } th, td { padding: 5px 8px 5px 0; border-bottom: 1px solid #dde2e8 }
  .n { text-align: right; font-variant-numeric: tabular-nums } .totals { display: flex; gap: 28px; margin-top: 16px } .totals b { display: block; font-size: 22px }
  .bars { display: flex; align-items: flex-end; gap: 6px; height: 90px } .bars div { flex: 1; background: #1a45c9; min-height: 1px }
  .dates { display: flex; justify-content: space-between; margin-top: 4px }
  </style></head><body>
  <h1>${esc(p.name)}</h1><p>Training report, ${day(from)} to ${day(today)}${p.goal ? `. Goal: ${esc(p.goal.toLowerCase())}` : ''}</p>
  <div class="totals"><div><b>${sessions}</b>workouts</div><div><b>${(sessions / (days / 7)).toFixed(1)}</b>a week</div>
  <div><b>${Math.round(w(volume)).toLocaleString()}</b>${unit} lifted</div><div><b>${sessions ? Math.round(minutes / sessions) : 0}</b>min average</div>
  ${change ? `<div><b>${change.percent >= 0 ? '+' : ''}${change.percent.toFixed(1)}%</b>strength, 30 days</div>` : ''}</div>
  <h2>Weekly volume (${unit})</h2><div class="bars">${weeks.map((x) => `<div style="height:${(x.volumeKg / peak) * 100}%"></div>`).join('')}</div>
  <div class="dates"><span>Week of ${day(weeks[0].start)}</span><span>Peak ${Math.round(w(peak === 1 ? 0 : peak)).toLocaleString()} ${unit}</span><span>This week</span></div>
  <h2>Main lifts</h2>${lifts.length ? `<table><tr><th>Exercise</th><th class="n">Sessions</th><th class="n">Heaviest</th><th class="n">Est. 1RM, first</th><th class="n">Est. 1RM, latest</th></tr>
  ${lifts.map((l) => `<tr><td>${esc(l.name)}</td><td class="n">${l.sessions}</td><td class="n">${w(l.top)} ${unit}</td><td class="n">${w(l.first)}</td><td class="n">${w(l.last)}</td></tr>`).join('')}</table>` : '<p>No loaded lifts in this period.</p>'}
  <h2>Sets per muscle</h2>${muscles.length ? `<table><tr><th>Muscle</th><th class="n">Working sets</th><th class="n">Days as main muscle</th></tr>
  ${muscles.map((m) => `<tr><td>${esc(m.muscle)}</td><td class="n">${m.sets}</td><td class="n">${m.days}</td></tr>`).join('')}</table><p>Secondary muscles count as half a set.</p>` : '<p>No sets in this period.</p>'}
  <h2>Standing records</h2>${p.records.length ? `<table><tr><th>Exercise</th><th class="n">Best set</th><th class="n">Date</th></tr>
  ${p.records.slice(0, 20).map((r) => `<tr><td>${esc(r.exercise_name)}</td><td class="n">${w(r.weight)} ${unit} x ${r.reps}</td><td class="n">${day(r.achieved_at)}</td></tr>`).join('')}</table>` : '<p>No records yet.</p>'}
  <p style="margin-top:20px">Made on this device by FitConnect. Estimated 1RM uses the Epley formula, capped at 12 reps.</p></body></html>`;
};
