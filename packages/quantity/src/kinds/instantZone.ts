import { remembered } from '../memo';

/** The furthest a `Date` reaches either side of the epoch, in milliseconds. */
export const MAX_DATE_MS = 8.64e15;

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

const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneFormat(timeZone: string | undefined): Intl.DateTimeFormat {
  return remembered(zoneFormats, timeZone ?? '', () => new Intl.DateTimeFormat('en-US', {
    era: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', timeZone,
  }));
}

/** The wall time `ms` reads as in `timeZone` (the viewer's when undefined), to the second; undefined past a Date. */
export function wallOf(ms: number, timeZone: string | undefined): WallTime | undefined {
  if (!(Math.abs(ms) <= MAX_DATE_MS)) return undefined;
  const parts = zoneFormat(timeZone).formatToParts(ms);
  const field = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const yearOfEra = field('year');
  return {
    year: parts.some((p) => p.type === 'era' && p.value === 'BC') ? 1 - yearOfEra : yearOfEra,
    month: field('month'), day: field('day'),
    hour: field('hour') % 24, minute: field('minute'), second: field('second'), ms: 0,
  };
}

/** Epoch milliseconds of `wall` in `timeZone`, the viewer's when undefined. */
export function msInZone(wall: WallTime, timeZone: string | undefined): number {
  const asUtc = utcMs(wall);
  const first = asUtc - offsetAt(asUtc, timeZone);
  const ms = asUtc - offsetAt(first, timeZone);
  return Math.abs(ms) <= MAX_DATE_MS ? ms : Number.NaN;
}

/** How far `timeZone`'s clock is ahead of UTC at `ms`, in milliseconds. */
function offsetAt(ms: number, timeZone: string | undefined): number {
  const whole = Math.floor(ms / 1000) * 1000;
  const seen = wallOf(whole, timeZone);
  return seen === undefined ? 0 : utcMs(seen) - whole;
}
