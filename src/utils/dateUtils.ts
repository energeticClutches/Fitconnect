/**
 * Local-calendar date helpers.
 *
 * Timestamps are persisted as absolute UTC instants (`new Date().toISOString()`),
 * which is correct and unambiguous. Everything the user sees, however, is a *local*
 * calendar day. `Date.prototype.toISOString()` yields the UTC day, so using it to
 * derive a calendar key silently shifts dates across the local-midnight boundary
 * (e.g. a 02:00 workout in UTC+5:30 is filed under the previous day).
 *
 * These helpers are the single supported way to turn a Date into a calendar key.
 * On the SQL side, use `date(col, 'localtime')` for the matching conversion.
 */

/** `YYYY-MM-DD` for the *local* calendar day of `d`. Never use toISOString() for this. */
export const toLocalDateStr = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** Today's local calendar day as `YYYY-MM-DD`. */
export const todayLocalStr = (): string => toLocalDateStr(new Date());

/**
 * Parses a `YYYY-MM-DD` calendar key back into a Date anchored at local noon.
 *
 * Noon (rather than midnight) keeps the date stable under DST transitions and
 * avoids `new Date('YYYY-MM-DD')` being interpreted as UTC midnight, which
 * renders as the previous day in every negative-offset timezone.
 */
export const parseLocalDateStr = (s: string): Date => new Date(`${s}T12:00:00`);

/** Adds `days` to a calendar key, returning a new `YYYY-MM-DD` key. */
export const addDaysToDateStr = (s: string, days: number): string => {
  const d = parseLocalDateStr(s);
  d.setDate(d.getDate() + days);
  return toLocalDateStr(d);
};
