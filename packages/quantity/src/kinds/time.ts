import { getOwn } from '@weasel-js/registry';
import { catalogUnit } from '../catalog';
import { signed, textOf, type DisplayKind, type Part } from '../kind';
import { parseSignedNumber } from '../number';
import { shiftedDecimal, timesWhole } from '../places';
import type { Unit } from '../units';
import { searchedChange } from '../searchedChange';
import { instantChangeMs, wallStepOf } from './instantChange';
import { instantMsOf } from './instantParse';
import { MAX_DATE_MS, viewerZone, wallOf } from './instantZone';

/** Milliseconds in one of each time unit a value can be tagged with, by name and by symbol. */
const MILLISECONDS: Readonly<Record<string, number>> = {
  ms: 1, millisecond: 1,
  s: 1000, second: 1000,
  min: 60_000, minute: 60_000,
  h: 3_600_000, hour: 3_600_000,
  d: 86_400_000, day: 86_400_000,
};

/** The time units a value can be tagged with, by name and by symbol. */
export const timeUnitNames = (): readonly string[] => Object.keys(MILLISECONDS);

/** Whole milliseconds in one `unit` when it is a time unit, else undefined. */
export const timeUnitMs = (unit: string): number | undefined => getOwn(MILLISECONDS, unit);

/** Whole milliseconds in one `unit`, a time unit in any text the catalog finds it by; 1000 for any other or none. The
 *  table answers first, so a unit registered over `s` leaves what `s` tags alone. */
export function msPer(unit: Unit | undefined): number {
  if (unit === undefined) return 1000;
  const named = timeUnitMs(unit);
  if (named !== undefined) return named;
  const u = catalogUnit(unit);
  return (u && timeUnitMs(u.name)) ?? 1000;
}

/** Seconds in one `unit`: a value tagged `ms` counts thousandths. Untagged, or in a unit that is not a time, 1. */
export function secondsPer(unit: Unit | undefined): number {
  return msPer(unit) / 1000;
}

/**
 * A point in time, shown as a date and time: `Nov 26, 2026, 2:32 PM`, `14:32`,
 * `2026-11-26 14:32`. A time is an offset from an origin, so its value is a
 * span in the same space as {@link DurationDisplay}'s: seconds, or the time unit
 * the value is tagged with, counted from `origin`. An instant plus a duration
 * is an instant, and two instants apart are a duration, by plain arithmetic.
 * Text reads back in the display's own locale form or as ISO 8601, a wall time
 * with no offset in the display's `timeZone`. The locale form reads in whatever
 * calendar the display writes (`th-TH`'s Buddhist years, a Japanese era, a
 * Hebrew or Chinese leap month), Intl being the only calendar model. A year
 * named only by its place in a cycle, as the Chinese and Korean calendars'
 * `dateStyle: 'long'` write it, reads as the nearest such year after the
 * origin, then before it, within the years a text with no year is looked for
 * in (1900, or the origin's year if earlier, to forty years past now); outside
 * them it is NaN, so that form does not read back far from the origin.
 */
export type InstantDisplay = { kind: 'instant' } & InstantOptions;

/** Formatting options for an instant in localized fields or ISO form. */
export type InstantOptions = ({
  /** Which fields show, as `Intl.DateTimeFormat` takes them. Default `{ dateStyle: 'medium', timeStyle: 'short' }`. */
  fields?: InstantFields;
  iso?: never;
} | {
  fields?: never;
  /** Written as ISO 8601 with a space, to the date, minute, or second: `2026-11-26 14:32`. */
  iso: 'date' | 'minute' | 'second';
}) & {
  /** IANA time zone. Default the viewer's. */
  timeZone?: string;
  /** Where the value counts from, in Unix epoch milliseconds. Default 0, the epoch itself. */
  origin?: number;
};

/** The `Intl.DateTimeFormat` options that name a single field of a date or time. */
export type InstantComponentField =
  | 'weekday' | 'era' | 'year' | 'month' | 'day' | 'dayPeriod'
  | 'hour' | 'minute' | 'second' | 'fractionalSecondDigits' | 'timeZoneName';

/** Options that go with either a style or single fields: the clock, calendar, digits and matching. */
export type InstantSharedFields =
  Omit<Intl.DateTimeFormatOptions, 'timeZone' | 'dateStyle' | 'timeStyle' | InstantComponentField>;

/** An instant shown by `dateStyle` and `timeStyle`, which `Intl` refuses beside any single field. */
export type InstantStyleFields = InstantSharedFields
  & Pick<Intl.DateTimeFormatOptions, 'dateStyle' | 'timeStyle'>
  & { [K in InstantComponentField]?: never };

/** An instant shown field by field (`year`, `hour`, `timeZoneName`, …), which `Intl` refuses beside a style. */
export type InstantComponentFields = InstantSharedFields
  & Pick<Intl.DateTimeFormatOptions, InstantComponentField>
  & { dateStyle?: never; timeStyle?: never };

/**
 * The fields an {@link InstantDisplay} shows: a style, or single fields, never both, since `Intl.DateTimeFormat`
 * throws on `{ dateStyle: 'short', hour: '2-digit' }`.
 */
export type InstantFields = InstantStyleFields | InstantComponentFields;

/** An {@link InstantDisplay}. */
export function instant(options: InstantOptions = {}): InstantDisplay {
  return { kind: 'instant', ...options };
}

const DEFAULT_FIELDS: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
function epochMs(value: number, d: InstantDisplay, unit: Unit | undefined): number {
  return (d.origin ?? 0) + timesWhole(value, msPer(unit));
}

/** Convert into tagged units while preserving the millisecond bucket Date reads. */
function valueAtEpoch(ms: number, d: InstantDisplay, unit: Unit | undefined): number {
  const origin = d.origin ?? 0;
  const per = msPer(unit);
  const value = (ms - origin) / per;
  const bucket = Math.trunc(ms);
  const actual = epochMs(value, d, unit);
  if (Math.trunc(actual) === bucket) return value;
  // TimeClip truncates toward zero. Correct the inverse in tagged units before trying the bucket's midpoint.
  const middle = bucket + Math.sign(bucket) * 0.5;
  const direction = Math.sign(middle - actual);
  const corrected = value + (ms - actual) / per + direction * Math.abs(value) * Number.EPSILON;
  if (Math.trunc(epochMs(corrected, d, unit)) === bucket) return corrected;
  const inside = (bucket - origin + Math.sign(bucket) * 0.5) / per;
  return Math.trunc(epochMs(inside, d, unit)) === bucket ? inside : value;
}

/** A proleptic Gregorian year as ISO 8601 writes it: 1 BC is `0000`, and past 0–9999 a sign and six digits, as `Date` does. */
function isoYear(year: number): string {
  if (year >= 0 && year <= 9999) return String(year).padStart(4, '0');
  return `${year < 0 ? '-' : '+'}${String(Math.abs(year)).padStart(6, '0')}`;
}

function isoParts(ms: number, d: InstantDisplay): Part[] {
  const wall = wallOf(ms, d.timeZone ?? viewerZone())!;
  const lit = (value: string): Part => ({ type: 'literal', value });
  const two = (type: string, n: number): Part => ({ type, value: String(n).padStart(2, '0') });
  const parts: Part[] = [{ type: 'year', value: isoYear(wall.year) }, lit('-'), two('month', wall.month), lit('-'), two('day', wall.day)];
  if (d.iso === 'date') return parts;
  parts.push(lit(' '), two('hour', wall.hour), lit(':'), two('minute', wall.minute));
  if (d.iso === 'second') parts.push(lit(':'), two('second', wall.second));
  return parts;
}

const PLAIN_NUMBER = /^[-+\u2212]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+\u2212]?\d+)?$/i;

/**
 * The value `text` writes as a plain number, where the display writes one: a time past a `Date`'s reach, which
 * `format` shows as its number. NaN for any other number, `2026` included, since no time in reach is written so.
 */
function beyondDates(text: string, d: InstantDisplay, unit: Unit | undefined): number {
  const t = text.trim();
  if (!PLAIN_NUMBER.test(t)) return Number.NaN;
  const value = parseSignedNumber(t);
  const ms = epochMs(value, d, unit);
  return Number.isFinite(ms) && Math.abs(ms) > MAX_DATE_MS ? value : Number.NaN;
}

function formatterOf(d: InstantDisplay, locale: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, { ...(d.fields ?? DEFAULT_FIELDS), timeZone: d.timeZone });
}

/** The text an instant display writes at each epoch millisecond in a Date's reach, its formatter made once. */
function instantTextAt(d: InstantDisplay, locale: string): (ms: number) => string {
  if (d.iso !== undefined) return (ms) => (Math.abs(ms) <= MAX_DATE_MS ? textOf(isoParts(ms, d)) : `${ms}`);
  const f = formatterOf(d, locale);
  return (ms) => (Math.abs(ms) <= MAX_DATE_MS ? f.format(ms) : `${ms}`);
}

/** The wall-clock run a scan of `d`'s text steps by, from the fields its formatter writes. */
function wallStep(ms: number, d: InstantDisplay, locale: string): number {
  if (d.iso !== undefined) return d.iso === 'date' ? 86_400_000 : d.iso === 'minute' ? 60_000 : 1000;
  const f = formatterOf(d, locale);
  return wallStepOf(new Set(f.formatToParts(ms).map((p) => p.type)), f.resolvedOptions().fractionalSecondDigits ?? 0);
}

/** The built-in `instant` kind, to spread into a `registerDisplayKind` replacement. */
export const instantKind: DisplayKind<InstantDisplay> = {
  kind: 'instant',
  untaggedUnit: 's',
  format: (value, d, ctx) => {
    const ms = epochMs(value, d, ctx.unit);
    if (!(Math.abs(ms) <= MAX_DATE_MS)) return [{ type: 'number', value: signed(String(value)) }];
    if (d.iso !== undefined) return isoParts(ms, d);
    return formatterOf(d, ctx.locale).formatToParts(ms).map((p) => ({ type: p.type, value: p.value }));
  },
  // A day period, a 12-hour time or a weekday comes round again, so a search could step over a whole change.
  nextChange: (value, rate, d, ctx) => {
    const per = msPer(ctx.unit);
    const ms = epochMs(value, d, ctx.unit);
    const textOfValue = (v: number) => textOf(instantKind.format(v, d, ctx));
    if (!(Math.abs(ms) <= MAX_DATE_MS)) return searchedChange(textOfValue, value, rate);
    const dir = rate > 0 ? 1 : -1;
    const textAt = instantTextAt(d, ctx.locale);
    const scan = instantChangeMs(ms, dir, textAt, d.timeZone ?? viewerZone(), wallStep(ms, d, ctx.locale));
    const travel = Math.abs(scan.at - ms) / per;
    const slack = scan.changed ? 4 * Number.EPSILON * Math.max(Math.abs(value), travel) : 0;
    const waited = (travel + slack) / Math.abs(rate);
    // Text that held for the whole scan, such as an era's or a fixed zone name, turns at most rarely and holds once
    // it turns, which a search finds.
    return scan.changed ? waited : waited + searchedChange(textOfValue, value + (scan.at - ms) / per, rate);
  },
  parse: (text, d, ctx) => {
    const reading = { fields: d.fields ?? DEFAULT_FIELDS, iso: d.iso !== undefined, timeZone: d.timeZone ?? viewerZone(), origin: d.origin ?? 0 };
    const ms = instantMsOf(text, reading, ctx.locale);
    return Number.isNaN(ms) ? beyondDates(text, d, ctx.unit) : valueAtEpoch(ms, d, ctx.unit);
  },
};

/** The units a {@link RelativeDisplay} counts in, smallest first. */
export type RelativeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

const RELATIVE_UNITS: readonly RelativeUnit[] = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year'];
// A month and a year are the Gregorian averages, so a count of them neither drifts nor jumps a leap day.
const UNIT_SECONDS: Readonly<Record<RelativeUnit, number>> = {
  second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629746, year: 31556952,
};
const DEFAULT_THRESHOLDS: Readonly<Record<RelativeUnit, number>> = {
  second: 60, minute: 60, hour: 24, day: 7, week: 5, month: 12, year: Infinity,
};

/**
 * A time read against now: `3 min. ago`, `in 2 hr.`. Its value is the time's
 * offset from now, in seconds or the time unit it is tagged with: negative is
 * past, as `Intl.RelativeTimeFormat` counts. So it moves as now does, at a rate
 * of −1 second per second, and a live readout of it is the offset when it was
 * taken read on at that rate. Counted in the largest unit whose count stays
 * under its threshold, and truncated: 3 min 59 s is `3 min. ago`. Typed text
 * does not read back.
 */
export type RelativeDisplay = {
  kind: 'relative';
  /** Default `'short'`. */
  style?: Intl.RelativeTimeFormatStyle;
  /** `'auto'` writes `now`, `yesterday`, `next week` where the locale has a word. Default `'always'`. */
  numeric?: Intl.RelativeTimeFormatNumeric;
  /** How many of each unit show before the next takes over. Default 60 s, 60 min, 24 h, 7 d, 5 wk, 12 mo.
   *  Year is the final unit and takes no threshold. */
  thresholds?: Partial<Record<Exclude<RelativeUnit, 'year'>, number>> & { year?: never };
  /** The smallest unit counted. Default `'second'`. */
  smallest?: RelativeUnit;
};

/** A {@link RelativeDisplay}. */
export function relative(options: Omit<RelativeDisplay, 'kind'> = {}): RelativeDisplay {
  return { kind: 'relative', ...options };
}

interface Counted {
  unit: RelativeUnit;
  count: number;
  /** Where a unit below would next take over, in seconds from now; 0 at the smallest. */
  floor: number;
}

/** The unit and whole count `seconds` (unsigned) shows in under `d`. */
function counted(seconds: number, d: RelativeDisplay): Counted {
  const units = RELATIVE_UNITS.slice(RELATIVE_UNITS.indexOf(d.smallest ?? 'second'));
  let floor = 0;
  for (const [i, unit] of units.entries()) {
    const count = Math.trunc(seconds / UNIT_SECONDS[unit]);
    const limit = d.thresholds?.[unit] ?? DEFAULT_THRESHOLDS[unit];
    if (count < limit || i === units.length - 1) return { unit, count, floor };
    // The count is whole, so this unit takes over again only once it falls below the threshold rounded up.
    floor = Math.max(floor, Math.ceil(limit) * UNIT_SECONDS[unit]);
  }
  throw new Error('unreachable');
}

const relativeSeconds = (value: number, unit: Unit | undefined): number =>
  shiftedDecimal(timesWhole(value, msPer(unit)), -3);

function relativeParts(value: number, d: RelativeDisplay, locale: string, unit: Unit | undefined, style?: Intl.RelativeTimeFormatStyle): Part[] {
  const seconds = relativeSeconds(value, unit);
  if (!Number.isFinite(seconds)) return [{ type: 'number', value: String(value) }];
  const { unit: shown, count } = counted(Math.abs(seconds), d);
  const f = new Intl.RelativeTimeFormat(locale, { style: style ?? d.style ?? 'short', numeric: d.numeric ?? 'always' });
  // −0 for a past time under one unit, so it reads `0 sec. ago` rather than `in 0 sec.`.
  return f.formatToParts(seconds < 0 ? -count : count, shown).map((p) =>
    p.type === 'literal' ? { type: 'literal', value: p.value } : { type: 'number', value: p.value });
}

/** Whether `d`'s text changes as a zero count of `unit` turns from future to past: `in 0 sec.` to `0 sec. ago`. */
function turnShows(d: RelativeDisplay, locale: string, unit: RelativeUnit): boolean {
  const f = new Intl.RelativeTimeFormat(locale, { style: d.style ?? 'short', numeric: d.numeric ?? 'always' });
  return f.format(0, unit) !== f.format(-0, unit);
}

/**
 * A hair past a boundary `away` seconds off, in seconds: a wake there finds the text already changed. Relative to the
 * offset, so it outlasts the rounding of `value + rate * t` at any scale, and at any rate stays a hair of the wait.
 */
const pastBy = (away: number): number => Math.max(away * 1e-12, 1e-12);

/** The built-in `relative` kind, to spread into a `registerDisplayKind` replacement. */
export const relativeKind: DisplayKind<RelativeDisplay> = {
  kind: 'relative',
  untaggedUnit: 's',
  format: (value, d, ctx) => relativeParts(value, d, ctx.locale, ctx.unit),
  speak: (value, d, ctx) => relativeParts(value, d, ctx.locale, ctx.unit, 'long').map((p) => p.value).join(''),
  parse: () => NaN,
  nextChange: (value, rate, d, ctx) => {
    const per = secondsPer(ctx.unit);
    const seconds = relativeSeconds(value, ctx.unit);
    const speed = Math.abs(rate) * per;
    if (speed === 0 || !Number.isFinite(seconds)) return Infinity;
    const away = Math.abs(seconds);
    const c = counted(away, d);
    // Moving away from now, the count next rises a whole unit; toward it, it falls at the larger of its own
    // floor and where the unit below takes over, and at now itself the sign turns.
    const receding = seconds === 0 ? rate > 0 : Math.sign(seconds) === Math.sign(rate);
    if (receding) {
      const next = (c.count + 1) * UNIT_SECONDS[c.unit];
      return (next - away + pastBy(next)) / speed;
    }
    const below = Math.max(c.count * UNIT_SECONDS[c.unit], c.floor);
    if (below > 0) return (away - below + pastBy(away)) / speed;
    // Where the text reads the same either side of now (`now`), it next changes as the count rises past it.
    const nearest = counted(0, d).unit;
    return (turnShows(d, ctx.locale, nearest) ? away + pastBy(away) : away + UNIT_SECONDS[nearest] + pastBy(UNIT_SECONDS[nearest])) / speed;
  },
};
