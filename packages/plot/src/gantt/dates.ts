/** Dates as a gantt writes them: Day.js formats read and written, strftime for the axis. Every instant is UTC. */
import type { TimeUnit } from '@weasel-js/scale';
import { plainDecimal, shiftedDecimal } from './decimal';

const TOKENS = ['YYYY', 'MMMM', 'MMM', 'SSS', 'YY', 'MM', 'DD', 'HH', 'hh', 'mm', 'ss', 'M', 'D', 'H', 'h', 'm', 's', 'A', 'a', 'X', 'x'] as const;
type Token = (typeof TOKENS)[number];
type Part = { token: Token } | { literal: string };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = MONTHS.map((name) => name.slice(0, 3));
const MERIDIEMS = ['AM', 'PM'];

/** A pattern matching any of `words`, each letter in either case. */
const anyCase = (words: readonly string[]) => words.map((w) => w.replace(/[a-z]/gi, (c) => `[${c.toUpperCase()}${c.toLowerCase()}]`)).join('|');

/** The month `name` stands for, 1 to 12, among `names` whatever its case; 0 for none. */
const monthNamed = (names: readonly string[], name: string) => names.findIndex((n) => n.toLowerCase() === name.toLowerCase()) + 1;

const PATTERN: Readonly<Record<Token, string>> = {
  MMMM: anyCase(MONTHS), MMM: anyCase(SHORT_MONTHS),
  A: anyCase(MERIDIEMS), a: anyCase(MERIDIEMS),
  YYYY: '\\d{4}', YY: '\\d{2}', MM: '\\d{2}', M: '\\d{1,2}', DD: '\\d{2}', D: '\\d{1,2}', HH: '\\d{2}', H: '\\d{1,2}',
  hh: '\\d{2}', h: '\\d{1,2}',
  mm: '\\d{2}', m: '\\d{1,2}', ss: '\\d{2}', s: '\\d{1,2}', SSS: '\\d{3}', X: '[+-]?\\d+(?:\\.\\d+)?', x: '[+-]?\\d+',
};

/** The default `dateFormat`. */
export const GANTT_DATE_FORMAT = 'YYYY-MM-DD';

/** `format` as tokens and the literal text between them; `[…]` is literal. */
function partsOf(format: string): Part[] {
  const parts: Part[] = [];
  let literal = '';
  for (let i = 0; i < format.length;) {
    const close = format[i] === '[' ? format.indexOf(']', i) : -1;
    if (close > i) {
      literal += format.slice(i + 1, close);
      i = close + 1;
      continue;
    }
    const token = TOKENS.find((t) => format.startsWith(t, i));
    if (token === undefined) {
      literal += format[i];
      i++;
      continue;
    }
    if (literal !== '') parts.push({ literal });
    literal = '';
    parts.push({ token });
    i += token.length;
  }
  if (literal !== '') parts.push({ literal });
  return parts;
}

/** `Date.UTC`, but reading years 0 to 99 as themselves rather than as 1900 to 1999. */
function utc(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number {
  const d = new Date(Date.UTC(2000, month, day, hour, minute, second, ms));
  d.setUTCFullYear(year, month, day);
  return d.getTime();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DAY = 86_400_000;

/** Each field's step from one date a format writes to the next, finest first. */
const STEPS: readonly (readonly [readonly Token[], number | 'month' | 'year'])[] = [
  [['x', 'X', 'SSS'], 1], [['ss', 's'], 1000], [['mm', 'm'], 60_000], [['HH', 'H', 'hh', 'h'], 3_600_000], [['DD', 'D'], DAY],
  [['MMMM', 'MMM', 'MM', 'M'], 'month'], [['YYYY', 'YY'], 'year'],
];

/** The step of the finest field `format` writes; `null` for a format of only literal text. */
function stepOf(format: string): number | 'month' | 'year' | null {
  const tokens = new Set(partsOf(format).flatMap((p) => ('token' in p ? [p.token] : [])));
  return STEPS.find(([fields]) => fields.some((t) => tokens.has(t)))?.[1] ?? null;
}

const MONTH = 30 * DAY;
const YEAR = 12 * MONTH;

/** The snap a time axis stepping in each calendar unit gives: weekly ticks step in days, quarterly in months. */
const UNIT_SNAP: Readonly<Record<TimeUnit, number>> = {
  millisecond: 1, second: 1000, minute: 60_000, hour: 3_600_000, day: DAY, month: MONTH, year: YEAR,
};

/** What a drag snaps to, in milliseconds: the unit `tickUnit` the time axis's ticks step in, never finer than the
 *  finest field `format` writes. A snap of {@link MONTH} or more stands for whole months (a year is 12), which
 *  {@link snapGantt} rounds to on the calendar. A day where neither says. */
export function ganttSnapFor(format: string, tickUnit?: TimeUnit): number {
  const step = stepOf(format);
  const field = step === 'month' ? MONTH : step === 'year' ? YEAR : step ?? 0;
  return Math.max(field, tickUnit === undefined ? 0 : UNIT_SNAP[tickUnit]) || DAY;
}

/** The first instant of month `month`, counted from January of year 0. */
const monthStart = (month: number) => utc(Math.floor(month / 12), ((month % 12) + 12) % 12, 1);

/** `t` rounded to the nearest whole `step`, as {@link ganttSnapFor} gives it: on the calendar for whole months. */
export function snapGantt(t: number, step: number): number {
  if (step < MONTH) return Math.round(t / step) * step;
  const months = Math.round(step / MONTH);
  const d = new Date(t);
  const lo = Math.floor((d.getUTCFullYear() * 12 + d.getUTCMonth()) / months) * months;
  const [a, b] = [monthStart(lo), monthStart(lo + months)];
  return t - a <= b - t ? a : b;
}

/** `text` read strictly in Day.js `format`, as milliseconds since the epoch; `null` when it does not read, or reads past
 *  what a number holds. Fields the format lacks default to 1970-01-01 00:00. */
export function parseGanttDate(text: string, format: string): number | null {
  const parts = partsOf(format);
  const m = new RegExp(`^${parts.map((p) => ('token' in p ? `(${PATTERN[p.token]})` : escapeRe(p.literal))).join('')}$`).exec(text.trim());
  if (m === null) return null;
  const f = { year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0, ms: 0 };
  let meridiem: 'am' | 'pm' | undefined;
  let hourRead = false;
  let group = 1;
  for (const p of parts) {
    if (!('token' in p)) continue;
    const text = m[group++]!;
    const n = Number(text);
    switch (p.token) {
      case 'X': { const ms = Number(shiftedDecimal(text, 3)); return Number.isFinite(ms) ? ms : null; }
      case 'x': return Number.isFinite(n) ? n : null;
      case 'YYYY': f.year = n; break;
      case 'YY': f.year = n + (n > 68 ? 1900 : 2000); break;
      case 'MMMM': f.month = monthNamed(MONTHS, text); break;
      case 'MMM': f.month = monthNamed(SHORT_MONTHS, text); break;
      case 'MM': case 'M': f.month = n; break;
      case 'DD': case 'D': f.day = n; break;
      case 'HH': case 'H': case 'hh': case 'h': f.hour = n; hourRead = true; break;
      case 'A': case 'a': meridiem = text.toLowerCase() === 'pm' ? 'pm' : 'am'; break;
      case 'mm': case 'm': f.minute = n; break;
      case 'ss': case 's': f.second = n; break;
      case 'SSS': f.ms = n; break;
    }
  }
  // A meridiem can come before the hour, so it applies once every field is read: 12 AM is 0 and 12 PM is 12.
  if (meridiem !== undefined && hourRead) {
    if (f.hour < 1 || f.hour > 12) return null;
    f.hour = (f.hour % 12) + (meridiem === 'pm' ? 12 : 0);
  }
  if (f.month < 1 || f.month > 12 || f.day < 1 || f.hour > 23 || f.minute > 59 || f.second > 59) return null;
  const t = utc(f.year, f.month - 1, f.day, f.hour, f.minute, f.second, f.ms);
  return new Date(t).getUTCDate() === f.day ? t : null;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The years a date in `format` reads back as: `YYYY` four digits, `YY` 1969 to 2068, none 1970; all with `X` or `x`. */
function yearsOf(parts: readonly Part[]): [number, number] | null {
  const tokens = parts.flatMap((p) => ('token' in p ? [p.token] : []));
  if (tokens.includes('X') || tokens.includes('x')) return null;
  let years: [number, number] = tokens.includes('YYYY') || tokens.includes('YY') ? [0, 9999] : [1970, 1970];
  if (tokens.includes('YY')) years = [Math.max(years[0], 1969), Math.min(years[1], 2068)];
  return years;
}

/** The years a date in `format` reads back as, first and last; `null` for an epoch format, which reads any. */
export const ganttYearsOf = (format: string): [number, number] | null => yearsOf(partsOf(format));

/** The first instant of `year`, years 0 to 99 included. */
export const ganttYearStart = (year: number): number => utc(year, 0, 1);

/** `t` held to the years a date in `parts` reads back as. */
function heldToYears(t: number, parts: readonly Part[]): number {
  const years = yearsOf(parts);
  return years === null ? t : Math.min(Math.max(t, utc(years[0], 0, 1)), utc(years[1] + 1, 0, 1) - 1);
}

/** The first instant after `t`, a date `format` reads back as, with its finest field one more; `Infinity` for a format
 *  of only literal text. */
export function nextGanttDate(t: number, format: string): number {
  const step = stepOf(format);
  if (step === null) return Infinity;
  if (typeof step === 'number') return t + step;
  const d = new Date(t);
  if (step === 'month') d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.getTime();
}

/** `t` written in Day.js `format`, held to the years the format reads back; `null` where that text reads back as a
 *  date other than the one `t` falls in, as when two dates a format writes alike (`YYYYMD`) read as the first. */
export function exactGanttDate(t: number, format: string): string | null {
  const text = formatGanttDate(t, format);
  const held = heldToYears(t, partsOf(format));
  const back = parseGanttDate(text, format);
  return back !== null && back <= held && held < nextGanttDate(back, format) ? text : null;
}

/** The calendar units a search for a writable date steps through, finest first. */
const UNITS: readonly (number | 'month' | 'year')[] = [1, 1000, 60_000, 3_600_000, DAY, 'month', 'year'];

/** The first boundary of `unit` after `t`. */
function nextBoundary(t: number, unit: number | 'month' | 'year'): number {
  if (typeof unit === 'number') return (Math.floor(t / unit) + 1) * unit;
  const d = new Date(t);
  return unit === 'month' ? utc(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) : utc(d.getUTCFullYear() + 1, 0, 1);
}

/** The text of the first date at or after `start` that `format` writes and reads back no earlier than `start`; `null`
 *  where none does within the years the format reads. The finest field the format writes is stepped through the rest
 *  of its run (the seconds of the minute `start` is in), then each coarser one from where the last left off, so a
 *  field that cannot reach `start` is never walked across a year. */
export function firstGanttDateFrom(start: number, format: string): string | null {
  const parts = partsOf(format);
  const years = yearsOf(parts);
  const last = years === null ? Infinity : utc(years[1] + 1, 0, 1) - 1;
  const reaches = (t: number): string | null => {
    const text = exactGanttDate(t, format);
    const back = text === null ? null : parseGanttDate(text, format);
    return back !== null && back >= start ? text : null;
  };
  const step = stepOf(format);
  if (step === null || !Number.isFinite(start)) return reaches(start);
  let t = start;
  for (let level = UNITS.indexOf(step); level < UNITS.length; level++) {
    const parent = UNITS[level + 1];
    const end = parent === undefined ? Infinity : nextBoundary(t, parent);
    for (let c = t; c < end && c <= last; c = nextBoundary(c, UNITS[level]!)) {
      const text = reaches(c);
      if (text !== null) return text;
    }
    if (!(end <= last)) return null;
    t = end;
  }
  return null;
}

/** `t` written in Day.js `format`, held to the years the format reads back. */
export function formatGanttDate(t: number, format: string): string {
  const parts = partsOf(format);
  t = heldToYears(t, parts);
  const d = new Date(t);
  const field: Readonly<Record<Token, () => string>> = {
    YYYY: () => pad(d.getUTCFullYear(), 4), YY: () => pad(d.getUTCFullYear() % 100), MM: () => pad(d.getUTCMonth() + 1),
    M: () => String(d.getUTCMonth() + 1), MMMM: () => MONTHS[d.getUTCMonth()]!, MMM: () => SHORT_MONTHS[d.getUTCMonth()]!,
    DD: () => pad(d.getUTCDate()), D: () => String(d.getUTCDate()),
    HH: () => pad(d.getUTCHours()), H: () => String(d.getUTCHours()), hh: () => pad(d.getUTCHours() % 12 || 12),
    h: () => String(d.getUTCHours() % 12 || 12), A: () => (d.getUTCHours() < 12 ? 'AM' : 'PM'), a: () => (d.getUTCHours() < 12 ? 'am' : 'pm'), mm: () => pad(d.getUTCMinutes()), m: () => String(d.getUTCMinutes()),
    ss: () => pad(d.getUTCSeconds()), s: () => String(d.getUTCSeconds()), SSS: () => pad(d.getUTCMilliseconds(), 3),
    X: () => shiftedDecimal(plainDecimal(t), -3), x: () => plainDecimal(Math.floor(t)),
  };
  return parts.map((p) => ('token' in p ? field[p.token]() : p.literal)).join('');
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** `t` written in strftime `format`: `%Y %y %m %d %e %b %B %a %A %H %I %M %S %p %j %%`; any other `%` sequence as is. */
export function strftime(t: number, format: string): string {
  const d = new Date(t);
  const hour = d.getUTCHours();
  const yearDay = Math.floor((t - utc(d.getUTCFullYear(), 0, 1)) / 86_400_000) + 1;
  const field: Readonly<Record<string, () => string>> = {
    Y: () => String(d.getUTCFullYear()), y: () => pad(d.getUTCFullYear() % 100), m: () => pad(d.getUTCMonth() + 1),
    d: () => pad(d.getUTCDate()), e: () => String(d.getUTCDate()).padStart(2, ' '), b: () => SHORT_MONTHS[d.getUTCMonth()]!,
    B: () => MONTHS[d.getUTCMonth()]!, a: () => DAYS[d.getUTCDay()]!.slice(0, 3), A: () => DAYS[d.getUTCDay()]!,
    H: () => pad(hour), I: () => pad(hour % 12 === 0 ? 12 : hour % 12), M: () => pad(d.getUTCMinutes()),
    S: () => pad(d.getUTCSeconds()), p: () => (hour < 12 ? 'AM' : 'PM'), j: () => pad(yearDay, 3), '%': () => '%',
  };
  return format.replace(/%(.)/g, (all, c: string) => (Object.hasOwn(field, c) ? field[c]!() : all));
}
