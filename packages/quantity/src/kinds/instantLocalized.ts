import { remembered } from '../memo';
import { isValid, wallOf, type WallTime } from './instantZone';

/** What an instant's text is read through: the display's own fields, zone and origin. */
export interface InstantReading {
  fields: Intl.DateTimeFormatOptions;
  iso: boolean;
  timeZone: string | undefined;
  /** Epoch milliseconds a reading with no date takes its date from. */
  origin: number;
}

/** How one display writes an instant: a pattern over its text, and what each captured run is. */
interface Shape {
  pattern: RegExp;
  /** The field each capture group holds, in order. */
  groups: readonly string[];
  /** For a field written as a word (a month, a day period, an era), its words, lowercased, to their values. */
  names: ReadonlyMap<string, ReadonlyMap<string, number>>;
  twoDigitYear: boolean;
  /** The locale's own digits to `0`–`9`, where it writes others. */
  digits?: ReadonlyMap<string, string>;
}

// A sample date whose every field differs from the others' and is past 12, so each field reads unambiguously.
const SAMPLE = Date.UTC(2026, 10, 26, 14, 32, 45, 678);
const BIDI = /[؜‎‏]/g;
const NUMERIC = new Set(['year', 'month', 'day', 'hour', 'minute', 'second', 'fractionalSecond']);

const shapes = new Map<string, Shape | undefined>();

/** The wall time `text` names as the display's locale writes it, or undefined where it does not read. */
export function localizedWall(text: string, reading: InstantReading, locale: string): WallTime | undefined {
  const key = JSON.stringify([locale, reading.fields, reading.timeZone ?? null]);
  const shape = remembered(shapes, key, () => shapeOf(locale, reading));
  if (shape === undefined) return undefined;
  let t = text.replace(BIDI, '');
  if (shape.digits) t = [...t].map((c) => shape.digits!.get(c) ?? c).join('');
  const m = shape.pattern.exec(t);
  if (!m) return undefined;
  const got = new Map<string, number>();
  for (const [i, field] of shape.groups.entries()) {
    const run = m[i + 1]!;
    const named = shape.names.get(field);
    if (named === undefined && !NUMERIC.has(field)) continue;
    const value = named ? named.get(run.toLowerCase()) : Number(run);
    if (value === undefined || Number.isNaN(value)) return undefined;
    got.set(field, field === 'fractionalSecond' ? Number(`0.${run}`) * 1000 : value);
  }
  return wallFrom(got, shape, reading);
}

function wallFrom(got: ReadonlyMap<string, number>, shape: Shape, reading: InstantReading): WallTime | undefined {
  const base = wallOf(reading.origin, reading.timeZone);
  if (base === undefined) return undefined;
  let year = got.get('year') ?? base.year;
  if (got.has('year') && shape.twoDigitYear) year = nearestCentury(year);
  if (got.get('era') === 0) year = 1 - year;
  let hour = got.get('hour') ?? 0;
  if (got.has('dayPeriod')) hour = (hour % 12) + (got.get('dayPeriod') === 1 ? 12 : 0);
  else if (hour === 24) hour = 0;
  const wall: WallTime = {
    year, month: got.get('month') ?? base.month, day: got.get('day') ?? base.day,
    hour, minute: got.get('minute') ?? 0, second: got.get('second') ?? 0, ms: got.get('fractionalSecond') ?? 0,
  };
  return isValid(wall) ? wall : undefined;
}

/** A two-digit year as the year ending in it that is nearest this one. */
function nearestCentury(yy: number): number {
  const now = new Date().getUTCFullYear();
  const year = now - (now % 100) + yy;
  return year > now + 50 ? year - 100 : year <= now - 50 ? year + 100 : year;
}

/** How `reading`'s fields write an instant in `locale`, read off one sample. Undefined for a calendar other than
 *  the Gregorian, whose years and months this does not count. */
function shapeOf(locale: string, reading: InstantReading): Shape | undefined {
  const f = new Intl.DateTimeFormat(locale, { ...reading.fields, timeZone: reading.timeZone });
  const { calendar, numberingSystem } = f.resolvedOptions();
  if (calendar !== 'gregory' && calendar !== 'iso8601') return undefined;
  const digits = numberingSystem === 'latn' ? undefined : digitsOf(locale, numberingSystem);
  // Words are read in UTC, so a sample at 03:00 is always before noon.
  const utc = new Intl.DateTimeFormat(locale, { ...reading.fields, timeZone: 'UTC' });
  const latin = (s: string) => (digits ? [...s].map((c) => digits.get(c) ?? c).join('') : s);
  const groups: string[] = [];
  const names = new Map<string, ReadonlyMap<string, number>>();
  let source = '';
  let twoDigitYear = false;
  for (const p of f.formatToParts(SAMPLE)) {
    if (p.type === 'literal') {
      source += literalPattern(p.value);
      continue;
    }
    const words = wordsOf(utc, p.type);
    if (words !== undefined && !(NUMERIC.has(p.type) && /^\d+$/.test(latin(p.value)))) {
      names.set(p.type, words);
      source += `(${[...words.keys()].sort((a, b) => b.length - a.length).map(escape).join('|')})`;
    } else if (NUMERIC.has(p.type)) {
      if (p.type === 'year') twoDigitYear = latin(p.value).length === 2;
      source += String.raw`(\d+)`;
    } else {
      source += '(.+?)';
    }
    groups.push(p.type);
  }
  const shape: Shape = { pattern: new RegExp(`^${source}$`, 'iu'), groups, names, twoDigitYear };
  if (digits) shape.digits = digits;
  return shape;
}

/** Literal text as a pattern: bidi marks dropped, and any run of space matching any run of space, or none. */
function literalPattern(value: string): string {
  return value.replace(BIDI, '').split(/\s+/).map(escape).join(String.raw`\s*`);
}

/** The words `utc` writes for a field it spells out, lowercased, to the value each stands for. */
function wordsOf(utc: Intl.DateTimeFormat, type: string): ReadonlyMap<string, number> | undefined {
  const dates: [number, number][] = type === 'month'
    ? Array.from({ length: 12 }, (_, i) => [Date.UTC(2026, i, 15, 12), i + 1])
    : type === 'dayPeriod'
      ? [[Date.UTC(2026, 0, 15, 3), 0], [Date.UTC(2026, 0, 15, 15), 1]]
      : type === 'era'
        ? [[Date.UTC(-100, 0, 15, 12), 0], [Date.UTC(2026, 0, 15, 12), 1]]
        : type === 'weekday'
          ? Array.from({ length: 7 }, (_, i) => [Date.UTC(2026, 0, 4 + i, 12), i])
          : [];
  if (dates.length === 0) return undefined;
  const words = new Map<string, number>();
  for (const [ms, value] of dates) {
    const word = utc.formatToParts(ms).find((p) => p.type === type)?.value.replace(BIDI, '');
    if (word !== undefined) words.set(word.toLowerCase(), value);
  }
  return words;
}

function digitsOf(locale: string, numberingSystem: string): ReadonlyMap<string, string> {
  const own = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false }).format(9876543210);
  return new Map([...own].reverse().map((c, i) => [c, String(i)]));
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}
