import { localizedWall, type InstantReading } from './instantLocalized';
import { isValid, msInZone, utcMs, type WallTime } from './instantZone';

const ISO =
  /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/** The form `Date#toString` writes, which names its own offset. */
const DATE_STRING =
  /^(?:([a-z]{3}) )?([a-z]{3}) (\d{2}) (-?\d{4,6}) (\d{2}):(\d{2}):(\d{2}) GMT([+-]\d{4})(?: \(.*\))?$/i;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * The epoch milliseconds `text` names when read as `reading` writes it: ISO 8601 (`2026-11-26 14:32`, `T` or a
 * space, an offset or `Z` optional) or the fields its locale's `Intl.DateTimeFormat` writes, in their order and
 * names. A wall time with no offset is read in the display's zone. NaN for anything else.
 */
export function instantMsOf(text: string, reading: InstantReading, locale: string): number {
  const t = text.trim();
  const iso = ISO.exec(t);
  if (iso) return isoMs(iso, reading);
  if (reading.iso) return Number.NaN;
  const dated = DATE_STRING.exec(t);
  if (dated) return dateStringMs(dated);
  const wall = localizedWall(t, reading, locale);
  return wall === undefined ? Number.NaN : msInZone(wall, reading.timeZone);
}

function isoMs(m: RegExpExecArray, reading: InstantReading): number {
  const wall: WallTime = {
    year: Number(m[1]), month: Number(m[2]), day: Number(m[3]),
    hour: Number(m[4] ?? 0), minute: Number(m[5] ?? 0), second: Number(m[6] ?? 0),
    ms: Number(`0.${m[7] ?? '0'}`) * 1000,
  };
  if (!isValid(wall)) return Number.NaN;
  const zone = m[8];
  if (zone === undefined) return msInZone(wall, reading.timeZone);
  if (zone.toUpperCase() === 'Z') return utcMs(wall);
  return utcMs(wall) - offsetMs(zone);
}

function dateStringMs(m: RegExpExecArray): number {
  const wall: WallTime = {
    year: Number(m[4]), month: MONTHS.indexOf(m[2]!.toLowerCase()) + 1, day: Number(m[3]),
    hour: Number(m[5]), minute: Number(m[6]), second: Number(m[7]), ms: 0,
  };
  if (!isValid(wall)) return Number.NaN;
  const utc = utcMs(wall);
  if (m[1] !== undefined && WEEKDAYS[new Date(utc).getUTCDay()] !== m[1].toLowerCase()) return Number.NaN;
  return utc - offsetMs(m[8]!);
}

/** An offset written `+hh`, `+hhmm` or `+hh:mm`, in milliseconds. NaN past `23:59`. */
function offsetMs(offset: string): number {
  const digits = offset.replace(':', '');
  const hours = Number(digits.slice(1, 3));
  const minutes = Number(digits.slice(3, 5) || 0);
  if (hours > 23 || minutes > 59) return Number.NaN;
  return (digits[0] === '-' ? -1 : 1) * (hours * 60 + minutes) * 60_000;
}
