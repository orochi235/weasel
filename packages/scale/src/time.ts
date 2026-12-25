import { proportion, tickCount, tickStep } from './linear';
import { replacedFormat } from './replacedFormat';
import type { ContinuousScale } from './types';
import { lerp, wrapPositive } from '@weasel-js/geom';

/** Options for {@link timeScale}. */
export interface TimeScaleOptions {
  /** Milliseconds since the epoch, as `Date.getTime` gives them. */
  domain: readonly [number, number];
  range: readonly [number, number];
}

/** A scale over instants, whose ticks fall on 1, 2 or 5 times a power of ten milliseconds below a second, or on whole seconds, minutes, hours, days, Mondays, months, or years, in UTC. */
export interface TimeScale extends ContinuousScale {
  readonly kind: 'time';
  tickFormat(count?: number): (value: number) => string;
  /** The calendar unit the ticks for `count` (default 5) step in: weekly ticks step in days, quarterly in months. */
  tickUnit(count?: number): TimeUnit;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 1970-01-05, the first Monday after the epoch, so weekly ticks start ISO 8601 weeks. */
const MONDAY = 4 * DAY;

/** A tick interval: a fixed span laid from the instant `from` (default the epoch), or a count of calendar months. */
type Interval = { ms: number; from?: number; months?: never; unit: TimeUnit } | { months: number; ms?: never; unit: TimeUnit };
/** A calendar step a time scale ticks by, and the precision {@link formatInstant} writes to. */
export type TimeUnit = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';

const INTERVALS: readonly Interval[] = [
  { ms: SECOND, unit: 'second' }, { ms: 5 * SECOND, unit: 'second' }, { ms: 15 * SECOND, unit: 'second' }, { ms: 30 * SECOND, unit: 'second' },
  { ms: MINUTE, unit: 'minute' }, { ms: 5 * MINUTE, unit: 'minute' }, { ms: 15 * MINUTE, unit: 'minute' }, { ms: 30 * MINUTE, unit: 'minute' },
  { ms: HOUR, unit: 'hour' }, { ms: 3 * HOUR, unit: 'hour' }, { ms: 6 * HOUR, unit: 'hour' }, { ms: 12 * HOUR, unit: 'hour' },
  { ms: DAY, unit: 'day' }, { ms: 2 * DAY, unit: 'day' }, { ms: 7 * DAY, from: MONDAY, unit: 'day' },
  { months: 1, unit: 'month' }, { months: 3, unit: 'month' }, { months: 12, unit: 'year' },
];

const MONTH_MS = 30 * DAY;
const spanOf = (i: Interval): number => i.ms ?? i.months * MONTH_MS;

/** The interval nearest a cut of `span` into `count` pieces: a 1, 2 or 5 step of milliseconds, no finer than one,
 *  below the table's start, and whole years past its end. */
function intervalFor(span: number, count: number): Interval {
  const target = span / Math.max(1, tickCount(count));
  if (target < SECOND) {
    const ms = Math.max(1, tickStep(0, span, count));
    if (ms < SECOND) return { ms, unit: 'millisecond' };
  }
  let best = INTERVALS[0]!;
  for (const i of INTERVALS) if (Math.abs(Math.log(spanOf(i) / target)) < Math.abs(Math.log(spanOf(best) / target))) best = i;
  if (best.unit === 'year' && target > 12 * MONTH_MS) {
    return { months: 12 * tickStep(0, target / (12 * MONTH_MS), 1), unit: 'year' };
  }
  return best;
}

/** The first instant of month `month`, counted from January of year 0. `Date.UTC` would read years 0 to 99 as
 *  1900 to 1999. */
function monthStart(month: number): number {
  const at = new Date(0);
  at.setUTCFullYear(Math.floor(month / 12), wrapPositive(month, 12), 1);
  return at.getTime();
}

/** The furthest instant from the epoch a `Date` holds, either way. */
const MAX_INSTANT = 8.64e15;

/** Every instant on `interval`'s grid from `lo` to `hi`, within what a `Date` holds. */
function gridTicks(lo: number, hi: number, interval: Interval): number[] {
  const out: number[] = [];
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return out;
  lo = Math.max(lo, -MAX_INSTANT);
  hi = Math.min(hi, MAX_INSTANT);
  if (lo > hi) return out;
  if (interval.ms !== undefined) {
    const from = interval.from ?? 0;
    for (let t = Math.ceil((lo - from) / interval.ms) * interval.ms + from; t <= hi; t += interval.ms) out.push(t);
    return out;
  }
  const at = new Date(lo);
  let month = at.getUTCFullYear() * 12 + at.getUTCMonth();
  month = Math.ceil(month / interval.months) * interval.months;
  const first = month;
  for (;; month += interval.months) {
    const t = monthStart(month);
    // NaN where the month starts before the first instant a Date holds, or past the last.
    if (Number.isNaN(t) && month === first) continue;
    if (!(t <= hi)) break;
    if (t < lo) continue;
    out.push(t);
  }
  return out;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
/** An ISO 8601 year: four digits at least, so years before 1000 read and sort as years, and past 9999 the signed
 *  six digits `Date` writes and parses. */
const isoYear = (year: number) => (year < 0 ? `-${pad(-year, 4)}` : year > 9999 ? `+${pad(year, 6)}` : pad(year, 4));

/** `t` written to the precision of `unit`. */
export function formatInstant(t: number, unit: TimeUnit): string {
  const d = new Date(t);
  const year = isoYear(d.getUTCFullYear());
  const month = `${year}-${pad(d.getUTCMonth() + 1)}`;
  const date = `${month}-${pad(d.getUTCDate())}`;
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  switch (unit) {
    case 'year': return year;
    case 'month': return month;
    case 'day': return date;
  }
  const seconds = unit === 'second' || unit === 'millisecond' ? d.getUTCSeconds() : 0;
  const ms = unit === 'millisecond' ? d.getUTCMilliseconds() : 0;
  // Midnight, to the unit's precision, reads as the date it starts, so an axis shows the day it crosses into.
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && seconds === 0 && ms === 0) return date;
  if (unit === 'millisecond') return `${time}:${pad(seconds)}.${pad(ms, 3)}`;
  return unit === 'second' ? `${time}:${pad(seconds)}` : time;
}

/** A time scale from `domain`, in milliseconds since the epoch, onto `range`. */
export function timeScale(opts: TimeScaleOptions): TimeScale {
  const [d0, d1] = opts.domain;
  const [r0, r1] = opts.range;
  // Ticks lie only where a Date holds an instant, so the span they cut is the part of the domain inside that.
  const span = Math.max(0, Math.min(Math.max(d0, d1), MAX_INSTANT) - Math.max(Math.min(d0, d1), -MAX_INSTANT));
  const { along, unmap } = proportion(d0, d1);
  const map = (v: number) => (d1 === d0 ? (r0 + r1) / 2 : lerp(r0, r1, along(v)));
  const interval = (count = 5) => intervalFor(span, count);
  const format = (v: number): string => formatInstant(v, interval().unit);
  const rangeAlong = proportion(r0, r1).along;
  return {
    kind: 'time',
    domain: [d0, d1],
    range: [r0, r1],
    position: map,
    invert: (at) => (r1 === r0 ? d0 : unmap(rangeAlong(at))),
    ticks: (count = 5) => {
      const out = gridTicks(Math.min(d0, d1), Math.max(d0, d1), interval(count));
      return d0 <= d1 ? out : out.reverse();
    },
    format,
    tickFormat(count) {
      const { unit } = interval(count);
      return replacedFormat(this, format) ?? ((v) => formatInstant(v, unit));
    },
    tickUnit: (count) => interval(count).unit,
  };
}
