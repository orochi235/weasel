import { localizedWall, type InstantReading } from './instantLocalized';
import { isValid, msInZone, utcMs, type WallTime } from './instantZone';

const ISO =
  /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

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
  // The form `Date#toString` writes names its own offset.
  if (/GMT[+-]\d{4}/.test(t)) return Date.parse(t);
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
  const digits = zone.replace(':', '');
  const offset = Number(digits.slice(1, 3)) * 60 + Number(digits.slice(3, 5) || 0);
  return utcMs(wall) - (zone[0] === '-' ? -offset : offset) * 60_000;
}
