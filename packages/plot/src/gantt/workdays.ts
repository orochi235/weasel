/** Day and week durations counted past a gantt's excluded days, by arithmetic over whole weeks rather than a walk. */

/** Milliseconds in a day. */
export const DAY = 86_400_000;
/** The furthest instant from the epoch a `Date` holds; from a start past it, no day is excluded. */
const MAX_INSTANT = 8.64e15;

/** The days a gantt's `excludes` takes out of its day and week durations, as UTC days since the epoch. */
export interface GanttExcludes {
  /** Excluded weekdays, 0 for Sunday; never all seven. */
  readonly weekdays: ReadonlySet<number>;
  /** Excluded dates that fall on a weekday not already excluded, ascending, without repeats. */
  readonly dates: readonly number[];
}

/** No day excluded. */
export const NO_EXCLUDES: GanttExcludes = { weekdays: new Set(), dates: [] };

/** The weekday of day `day` since the epoch, 0 for Sunday. */
const weekdayOf = (day: number) => (((day + 4) % 7) + 7) % 7;

/** Exclusions of `weekdays` (0 for Sunday) and of days `dates` since the epoch; none at all when every weekday is. */
export function createGanttExcludes(weekdays: Iterable<number>, dates: Iterable<number>): GanttExcludes {
  const days = new Set(weekdays);
  if (days.size === 7) return NO_EXCLUDES;
  const listed = [...new Set(dates)].filter((d) => !days.has(weekdayOf(d))).sort((a, b) => a - b);
  return { weekdays: days, dates: listed };
}

/** How many of ascending `days` fall before `day`. */
function countBelow(days: readonly number[], day: number): number {
  let lo = 0;
  let hi = days.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (days[mid]! < day) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Whether day `day` since the epoch is one `ex` excludes. */
export function isExcludedDay(ex: GanttExcludes, day: number): boolean {
  if (ex.weekdays.has(weekdayOf(day))) return true;
  const i = countBelow(ex.dates, day);
  return ex.dates[i] === day;
}

/** How many days from `from` up to, not including, `to` no exclusion takes. */
function workdaysIn(ex: GanttExcludes, from: number, to: number): number {
  if (!(to > from)) return 0;
  const weeks = Math.floor((to - from) / 7);
  let count = weeks * (7 - ex.weekdays.size);
  // At most six days remain; the cap holds where a day is too fine to move a float.
  for (let d = from + weeks * 7, k = 0; d < to && k < 7; d++, k++) if (!ex.weekdays.has(weekdayOf(d))) count++;
  return count - (countBelow(ex.dates, to) - countBelow(ex.dates, from));
}

/** The `k`th day from `from` on, `k` at least 1, that no excluded weekday takes. */
function nthWeekdayFrom(ex: GanttExcludes, from: number, k: number): number {
  const per = 7 - ex.weekdays.size;
  const weeks = Math.floor((k - 1) / per);
  let left = Math.min(per, Math.max(1, k - weeks * per));
  let d = from + weeks * 7;
  for (let i = 0; i < 14; i++, d++) if (!ex.weekdays.has(weekdayOf(d)) && --left === 0) return d;
  return d;
}

/** The `k`th day from `from` on, `k` at least 1, that no exclusion takes. */
function nthWorkdayFrom(ex: GanttExcludes, from: number, k: number): number {
  let day = nthWeekdayFrom(ex, from, k);
  for (let skipped = 0; ;) {
    const listed = countBelow(ex.dates, day + 1) - countBelow(ex.dates, from);
    if (listed <= skipped) return day;
    skipped = listed;
    day = nthWeekdayFrom(ex, from, k + skipped);
  }
}

const countsNone = (ex: GanttExcludes, start: number) =>
  (ex.weekdays.size === 0 && ex.dates.length === 0) || !(Math.abs(start) <= MAX_INSTANT);

/** Where `days` days of time from `start` run out, time on an excluded day not counting. */
export function addWorkdays(start: number, days: number, ex: GanttExcludes): number {
  if (!(days > 0) || countsNone(ex, start)) return start + days * DAY;
  const first = Math.floor(start / DAY);
  const need = days * DAY + (isExcludedDay(ex, first) ? 0 : start - first * DAY);
  const k = Math.ceil(need / DAY);
  return nthWorkdayFrom(ex, first, k) * DAY + (need - (k - 1) * DAY);
}

/** The days of time from `start` to `end` not on an excluded day, as {@link addWorkdays} counts them. */
export function workdaysBetween(start: number, end: number, ex: GanttExcludes): number {
  if (countsNone(ex, start)) return (end - start) / DAY;
  if (!(end > start)) return 0;
  const first = Math.floor(start / DAY);
  const last = Math.floor(end / DAY);
  if (first === last) return isExcludedDay(ex, first) ? 0 : (end - start) / DAY;
  let ms = isExcludedDay(ex, first) ? 0 : (first + 1) * DAY - start;
  ms += workdaysIn(ex, first + 1, last) * DAY;
  if (!isExcludedDay(ex, last)) ms += end - last * DAY;
  return ms / DAY;
}
