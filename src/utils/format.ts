/** Numbers and dates as the app writes them. No Intl: Hermes builds differ in what they include. */
import { addDaysToDateStr, parseLocalDateStr, toLocalDateStr, todayLocalStr } from './dateUtils';
import { toDisplayWeight } from './unitConversion';

export const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 12450 -> "12,450". */
export const grouped = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Short form for axes and tight cells: 12450 -> "12.5k". */
/** `from` is where thousands turn into k: lower it where four digits would not fit. */
export const compact = (n: number, from = 10000): string =>
  Math.abs(n) >= from ? `${+(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : grouped(n);

export const unitLabel = (unit: string): string => (unit === 'lbs' ? 'lb' : 'kg');
export const weightIn = (kg: number, unit: string): number => toDisplayWeight(kg, unit);
export const weightText = (kg: number, unit: string): string => String(toDisplayWeight(kg, unit));
export const volumeText = (kg: number, unit: string): string => grouped(toDisplayWeight(kg, unit));

export const plural = (n: number, one: string, many = `${one}s`): string => `${grouped(n)} ${n === 1 ? one : many}`;

/** Local calendar day of a stored instant. */
export const dayOf = (iso: string): string => (iso.length === 10 ? iso : toLocalDateStr(new Date(iso)));

/** "Mon 5 Jan", with the year once it is not this one. */
export const dateText = (iso: string, opts: { weekday?: boolean; today?: string } = {}): string => {
  const d = parseLocalDateStr(dayOf(iso));
  const now = parseLocalDateStr(opts.today ?? todayLocalStr());
  const base = `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return `${opts.weekday === false ? '' : `${DAYS_SHORT[d.getDay()]} `}${base}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
};

/** "Today", "Yesterday", "Tomorrow", otherwise the date. */
export const relativeDay = (iso: string, today = todayLocalStr()): string => {
  const day = dayOf(iso);
  if (day === today) return 'Today';
  if (day === addDaysToDateStr(today, -1)) return 'Yesterday';
  if (day === addDaysToDateStr(today, 1)) return 'Tomorrow';
  return dateText(day, { today });
};

export const durationText = (seconds: number): string => {
  const m = Math.round(seconds / 60);
  return m < 60 ? `${Math.max(1, m)} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};

/** 75 -> "1:15", 3725 -> "1:02:05". */
export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};

/** Minutes after midnight -> "18:00". */
export const timeOfDay = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Sets as a lifter writes them: "60 × 8, 8, 7" while the weight holds, then the next weight. */
export const setsText = (sets: { weight: number; reps: number }[], unit: string, timed = false): string => {
  const groups: { w: number; reps: number[] }[] = [];
  for (const s of sets) {
    const w = weightIn(s.weight, unit);
    const last = groups[groups.length - 1];
    if (last && last.w === w) last.reps.push(s.reps);
    else groups.push({ w, reps: [s.reps] });
  }
  return groups.map((g) => (g.w > 0 ? `${g.w} × ${g.reps.join(', ')}` : g.reps.join(', '))).join('  ') + (timed ? ' s' : '');
};
