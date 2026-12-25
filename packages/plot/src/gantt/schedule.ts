/** A gantt's tasks resolved to instants: dependencies followed, durations counted past excluded days. */
import { lerp, maxOf, minOf } from '@weasel-js/geom';
import { GANTT_DATE_FORMAT, formatGanttDate, ganttYearStart, ganttYearsOf, parseGanttDate } from './dates';
import type { GanttData, GanttTask, GanttUnit } from './types';
import { DAY, addWorkdays, createGanttExcludes, workdaysBetween, type GanttExcludes } from './workdays';

export { DAY };
const HOUR = 3_600_000;
const FIXED: Readonly<Partial<Record<GanttUnit, number>>> = { ms: 1, s: 1000, m: 60_000, h: HOUR };
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Where one task runs, in milliseconds since the epoch. */
export interface GanttSpan {
  start: number;
  end: number;
}

/** Every task's span, by section and place in it, and the instants they cover between them. */
export interface GanttSchedule {
  spans: readonly (readonly GanttSpan[])[];
  domain: readonly [number, number];
}

/** The chart's `dateFormat`, or the default. */
export const dateFormatOf = (data: GanttData): string => data.dateFormat?.trim() || GANTT_DATE_FORMAT;

const dayOf = (t: number) => Math.floor(t / DAY);

/** Whether an `excludes` entry names days of the week (`weekends`, a weekday's name) rather than a date. */
export function excludesWeekdays(raw: string): boolean {
  const word = raw.trim().toLowerCase();
  return word === 'weekends' || WEEKDAYS.includes(word);
}

/** The days `excludes` names. With every weekday excluded, none is. */
export function excludedDays(data: GanttData): GanttExcludes {
  const format = dateFormatOf(data);
  const weekdays = new Set<number>();
  const dates = new Set<number>();
  for (const raw of data.excludes ?? []) {
    const word = raw.trim().toLowerCase();
    if (word === 'weekends') {
      weekdays.add(0);
      weekdays.add(6);
    } else if (WEEKDAYS.includes(word)) {
      weekdays.add(WEEKDAYS.indexOf(word));
    } else {
      const t = parseGanttDate(raw, format);
      if (t !== null) dates.add(dayOf(t));
    }
  }
  return createGanttExcludes(weekdays, dates);
}

/** `t` moved by a whole `months` calendar months, a day past the target month's last held to it, as Day.js adds
 *  months; `NaN` past the instants a `Date` holds. */
function addWholeMonths(t: number, months: number): number {
  const d = new Date(t);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months, 1);
  const last = new Date(d.getTime());
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(day, last.getUTCDate()));
  return d.getTime();
}

/** `t` moved by `months` calendar months, a day past the target month's last held to it, as Day.js adds months; a
 *  fraction of a month that share of the way to the next whole month, so a longer duration never ends sooner. Past
 *  the instants a `Date` holds, by 30 days a month. */
function addMonths(t: number, months: number): number {
  const whole = Math.trunc(months);
  const part = months - whole;
  const at = addWholeMonths(t, whole);
  const end = part === 0 ? at : lerp(at, addWholeMonths(t, whole + Math.sign(part)), Math.abs(part));
  return Number.isNaN(end) ? t + months * 30 * DAY : end;
}

/** Where a task of `amount` `unit`s from `start` ends, held to what a number holds. Days and weeks count only days not
 *  `excluded`. */
export function addGanttDuration(start: number, amount: number, unit: GanttUnit, excluded: GanttExcludes): number {
  return Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, endAfter(start, amount, unit, excluded)));
}

/** {@link addGanttDuration}'s end before it is held to what a number holds. */
function endAfter(start: number, amount: number, unit: GanttUnit, excluded: GanttExcludes): number {
  const n = Number.isFinite(amount) ? amount : 0;
  const fixed = FIXED[unit];
  if (fixed !== undefined) return start + n * fixed;
  if (unit === 'M' || unit === 'y') return addMonths(start, unit === 'y' ? n * 12 : n);
  return addWorkdays(start, unit === 'w' ? n * 7 : n, excluded);
}

/** The whole number of `unit`s from `start` whose end by {@link addGanttDuration} falls nearest `end`. */
export function ganttDurationBetween(start: number, end: number, unit: GanttUnit, excluded: GanttExcludes): number {
  const fixed = FIXED[unit];
  if (fixed !== undefined) return Math.round((end - start) / fixed);
  if (unit === 'M' || unit === 'y') return monthsBetween(start, end, unit === 'y' ? 12 : 1);
  const counted = workdaysBetween(start, end, excluded) / (unit === 'w' ? 7 : 1);
  // An end in an excluded gap lies between the two counts around it, and either end can be the nearer.
  const near = Math.round(counted);
  const other = near > counted ? near - 1 : near + 1;
  const off = (n: number) => Math.abs(addGanttDuration(start, n, unit, excluded) - end);
  return off(other) < off(near) ? other : near;
}

/** The whole number of `per`-month steps from `start` whose end by {@link addMonths} falls nearest `end`. */
function monthsBetween(start: number, end: number, per: number): number {
  const from = new Date(start);
  const to = new Date(end);
  const months = Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())
    ? (end - start) / (30 * DAY)
    : (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  const guess = Math.round(months / per);
  let best = guess;
  for (const n of [guess - 1, guess + 1]) {
    if (Math.abs(addMonths(start, n * per) - end) < Math.abs(addMonths(start, best * per) - end)) best = n;
  }
  return best;
}

/**
 * Every node's value, each node's dependencies resolved before it, in the order `depsOf` lists them, from node 0 up.
 * Node 2i + 1 depends first on node 2i. A dependency still being resolved, the far end of a cycle, takes `cycle`, and so
 * does an odd node whose even partner is still being resolved, so a cycle never breaks the edge between the two.
 * Walked with a stack of its own, so a long chain of dependencies does not overflow the call stack.
 */
function resolveNodes(
  count: number, depsOf: (n: number) => readonly (number | null)[], combine: (n: number, values: readonly number[]) => number,
  cycle: number,
): number[] {
  const values: number[] = new Array(count);
  const busy = new Uint8Array(count);
  const frames: { n: number; deps: readonly (number | null)[]; got: number[] }[] = [];
  const enter = (n: number) => {
    busy[n] = 1;
    frames.push({ n, deps: depsOf(n), got: [] });
  };
  for (let root = 0; root < count; root++) {
    if (values[root] !== undefined) continue;
    enter(root);
    while (frames.length > 0) {
      const f = frames.at(-1)!;
      if (f.got.length < f.deps.length) {
        const d = f.deps[f.got.length]!;
        if (d === null || busy[d] === 1 || (d % 2 === 1 && busy[d - 1] === 1)) f.got.push(cycle);
        else if (values[d] !== undefined) f.got.push(values[d]!);
        else enter(d);
        continue;
      }
      const value = combine(f.n, f.got);
      busy[f.n] = 0;
      values[f.n] = value;
      frames.pop();
      frames.at(-1)?.got.push(value);
    }
  }
  return values;
}

/** A day from `t`, or as far as the next double can be where a day is too fine to move it. */
function widened(t: number): [number, number] {
  const by = Math.max(DAY, Math.abs(t) * Number.EPSILON);
  return Number.isFinite(t + by) ? [t, t + by] : [t - by, t];
}

/** The start of `today`'s day as `format` reads it back: today for a dated format, 1970-01-01 for one with no year;
 *  where today lies outside the years the format reads, the first instant of those. */
function todayIn(today: number, format: string): number {
  const years = ganttYearsOf(format);
  const year = new Date(today).getUTCFullYear();
  if (years !== null && (year < years[0] || year > years[1])) return ganttYearStart(years[0]);
  const back = parseGanttDate(formatGanttDate(dayOf(today) * DAY, format), format);
  return back === null ? dayOf(today) * DAY : dayOf(back) * DAY;
}

/** Each task with where it sits, in document order. */
export function ganttTasks(data: GanttData): { task: GanttTask; section: number; index: number }[] {
  return data.sections.flatMap((s, section) => s.tasks.map((task, index) => ({ task, section, index })));
}

/**
 * Every task's span. A date that does not read in the `dateFormat`, an id no task holds, and the far end of a
 * dependency cycle all resolve to the chart's first date: its earliest written start, else the start of `today`'s
 * day as the `dateFormat` reads it back. An end before its start is moved up to the start.
 */
export function scheduleGantt(data: GanttData, today = Date.now()): GanttSchedule {
  const format = dateFormatOf(data);
  const excluded = excludedDays(data);
  const flat = ganttTasks(data);
  const byId = new Map<string, number>();
  flat.forEach(({ task }, i) => {
    if (task.id !== undefined && !byId.has(task.id)) byId.set(task.id, i);
  });
  const written = flat.flatMap(({ task }) => (task.start.kind === 'date' ? [parseGanttDate(task.start.date, format)] : []))
    .filter((t): t is number => t !== null);
  const first = written.length > 0 ? minOf(written) : todayIn(today, format);
  // Node 2i is task i's start, 2i + 1 its end; `null` stands for `first`.
  const ref = (ids: readonly string[], end: number) => ids.map((id) => (byId.has(id) ? 2 * byId.get(id)! + end : null));
  const depsOf = (n: number): (number | null)[] => {
    const i = Math.floor(n / 2);
    const { start, end } = flat[i]!.task;
    if (n % 2 === 1) return [2 * i, ...(end.kind === 'until' ? ref(end.ids, 0) : [])];
    if (start.kind === 'date') return [];
    if (start.kind === 'previous') return i === 0 ? [null] : [2 * i - 1];
    return ref(start.ids, 1);
  };
  const combine = (n: number, values: readonly number[]): number => {
    const { start, end } = flat[Math.floor(n / 2)]!.task;
    if (n % 2 === 0) {
      if (start.kind === 'date') return parseGanttDate(start.date, format) ?? first;
      return values.length > 0 ? maxOf(values) : first;
    }
    const from = values[0]!;
    let at: number;
    if (end.kind === 'date') at = parseGanttDate(end.date, format) ?? from;
    else if (end.kind === 'duration') at = addGanttDuration(from, end.amount, end.unit, excluded);
    else at = values.length > 1 ? minOf(values.slice(1)) : from;
    return Math.max(from, at);
  };
  const resolved = resolveNodes(flat.length * 2, depsOf, combine, first);
  const starts = resolved.filter((_, n) => n % 2 === 0);
  const ends = resolved.filter((_, n) => n % 2 === 1);
  const spans = data.sections.map(() => [] as GanttSpan[]);
  flat.forEach(({ section }, i) => spans[section]!.push({ start: starts[i]!, end: ends[i]! }));
  const all = spans.flat();
  const lo = all.length > 0 ? minOf(all, (s) => s.start) : first;
  const hi = all.length > 0 ? maxOf(all, (s) => s.end) : first;
  return { spans, domain: hi > lo ? [lo, hi] : widened(lo) };
}
