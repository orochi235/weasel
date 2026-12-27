import { remembered } from '../memo';

/** The furthest a `Date` reaches either side of the epoch, in milliseconds. */
export const MAX_DATE_MS = 8.64e15;

/** Whether a `Date` holds `ms`, and so whether Intl formats it rather than throwing: NaN is not held. */
export const inReach = (ms: number): boolean => Math.abs(ms) <= MAX_DATE_MS;

/** A wall-clock reading in the proleptic Gregorian calendar, its month counted from 1 and 1 BC its year 0. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
}

/** Epoch milliseconds of `wall` read as UTC, for any year, 0 through 99 included. */
export function utcMs(w: WallTime): number {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(w.year, w.month - 1, w.day);
  date.setUTCHours(w.hour, w.minute, w.second, w.ms);
  return date.getTime();
}

/** Whether `wall` names a real date and time: no 31 November, no 25:00. */
export function isValid(w: WallTime): boolean {
  if (w.hour > 23 || w.minute > 59 || w.second > 59) return false;
  const back = wallOf(utcMs(w), 'UTC');
  return back !== undefined && back.year === w.year && back.month === w.month && back.day === w.day;
}

/** The viewer's time zone as it is now: asked each time, since it can change while the page is open. */
export const viewerZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone;

const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  return remembered(zoneFormats, timeZone, () => new Intl.DateTimeFormat('en-US', {
    era: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', timeZone,
  }));
}

/** The wall time `ms` reads as in `timeZone`, to the second; undefined past a Date. */
export function wallOf(ms: number, timeZone: string): WallTime | undefined {
  if (!inReach(ms)) return undefined;
  const parts = zoneFormat(timeZone).formatToParts(ms);
  const field = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const yearOfEra = field('year');
  return {
    year: parts.some((p) => p.type === 'era' && p.value === 'BC') ? 1 - yearOfEra : yearOfEra,
    month: field('month'), day: field('day'),
    hour: field('hour') % 24, minute: field('minute'), second: field('second'), ms: 0,
  };
}

const DAY_MS = 86_400_000;

/**
 * Every instant that reads as `wall` in `timeZone`: none where a clock change skips it, two where one repeats it.
 * Of two, the earlier is first, as `Date` and Temporal's `'compatible'` take it, on either side of UTC.
 */
export function instantsInZone(wall: WallTime, timeZone: string): number[] {
  const asUtc = utcMs(wall);
  const near = offsetAt(asUtc, timeZone);
  const offsets = new Set([
    offsetAt(asUtc - near, timeZone), near, offsetAt(asUtc - DAY_MS, timeZone), offsetAt(asUtc + DAY_MS, timeZone),
  ]);
  return [...offsets].map((offset) => asUtc - offset)
    .filter((ms) => inReach(ms) && asUtc - ms === offsetAt(ms, timeZone))
    .sort((a, b) => a - b);
}

/**
 * Where a time known only to the day, hour or minute may stand for any instant inside it: `wall`'s own instants, then
 * the clock change on its date, the first instant there when the change skips `wall`.
 */
export function instantsFrom(wall: WallTime, timeZone: string): number[] {
  const own = instantsInZone(wall, timeZone);
  const asUtc = Math.floor(utcMs(wall) / 1000) * 1000;
  const turn = turnBetween(asUtc - DAY_MS, asUtc + 2 * DAY_MS, timeZone);
  const at = turn === undefined ? undefined : wallOf(turn, timeZone);
  const sameDate = at !== undefined && at.year === wall.year && at.month === wall.month && at.day === wall.day;
  return sameDate ? [...own, turn!] : own;
}

/** The instant between two whole seconds at which `timeZone`'s offset changes, undefined where both share one. */
export function turnBetween(from: number, to: number, timeZone: string): number | undefined {
  const before = offsetAt(from, timeZone);
  if (offsetAt(to, timeZone) === before) return undefined;
  let lo = from;
  let hi = to;
  while (hi - lo > 1000) {
    const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
    if (offsetAt(mid, timeZone) === before) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** How far `timeZone`'s clock is ahead of UTC at `ms`, in milliseconds. */
export function offsetAt(ms: number, timeZone: string): number {
  const whole = Math.floor(ms / 1000) * 1000;
  const seen = wallOf(whole, timeZone);
  return seen === undefined ? 0 : utcMs(seen) - whole;
}
