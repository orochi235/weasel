import { latinDigits } from '../number';
import { MONTH_DAYS, noon } from './calendarDays';
import { calendarOf, type DisplayCalendar } from './instantCalendar';
import { inReach } from './instantZone';

/** The fields a text holds, by name: the numbers, and the words in one case with each run of space as one. */
export interface Captured {
  numbers: ReadonlyMap<string, number>;
  words: ReadonlyMap<string, string>;
}

/** How one display writes an instant. */
export interface Shape {
  /** The fields `text` holds, or undefined where it is not laid out as this display writes. */
  read(text: string): Captured | undefined;
  /** Whether this display writes every field of `shown` for the instant `ms`. */
  writes(ms: number, shown: Captured): boolean;
  /** The zone's name at `ms`, as {@link Captured} holds it; undefined past a Date's reach. */
  zoneNameAt(ms: number): string | undefined;
  /** For a month, weekday or era written as a word, each word to the values it can stand for. */
  senses: ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>;
  twoDigitYear: boolean;
  /** For a display that writes a date in a calendar other than the Gregorian, the days its date fields name. */
  calendar: DisplayCalendar | undefined;
}

const SAMPLE = Date.UTC(2026, 10, 26, 14, 32, 45, 678);
const NUMERIC = new Set(['year', 'relatedYear', 'month', 'day', 'hour', 'minute', 'second', 'fractionalSecond']);
const DATE_FIELDS = new Set(['era', 'year', 'relatedYear', 'yearName', 'month', 'day', 'weekday']);

/** How `fields` write an instant in `locale` and `timeZone`, read off samples. */
export function shapeOf(locale: string, fields: Intl.DateTimeFormatOptions, timeZone: string): Shape {
  const f = new Intl.DateTimeFormat(locale, { ...fields, timeZone });
  const { calendar, numberingSystem } = f.resolvedOptions();
  const gregorian = calendar === 'gregory' || calendar === 'iso8601';
  const utc = new Intl.DateTimeFormat(locale, { ...fields, timeZone: 'UTC' });
  const written = new Intl.Locale(locale, { numberingSystem }).toString();
  // The display's own digits, which its fields may name, and the locale's, which its keyboard types.
  const latin = (s: string) => latinDigits(latinDigits(s, written), locale);
  const fold = (s: string) => oneCase(latin(s), locale);
  // A field read as a number, a word, or either: a number where it is one or spells one, a word otherwise.
  const groups: { field: string; as: 'number' | 'word' | 'either' }[] = [];
  const senses = new Map<string, ReadonlyMap<string, readonly number[]>>();
  const spellings = new Map<string, number | undefined>();
  let source = '';
  let twoDigitYear = false;
  for (const p of f.formatToParts(SAMPLE)) {
    if (p.type === 'literal') {
      source += spaced(fold(p.value));
      continue;
    }
    const numeric = NUMERIC.has(p.type) && /^\d+$/.test(latin(p.value));
    const spelled = gregorian ? undefined : spelledOf(utc, p.type, calendar, fold);
    const words = numeric ? undefined : wordsOf(utc, p.type, fold, gregorian ? WORD_SAMPLES : CALENDAR_WORD_SAMPLES);
    const alternatives = (keys: Iterable<string>): string => [...keys].sort((x, y) => y.length - x.length).map(spaced).join('|');
    for (const [word, n] of spelled ?? []) spellings.set(word, n);
    let as: 'number' | 'word' | 'either' = numeric ? 'number' : 'word';
    if (numeric) {
      if (p.type === 'year') twoDigitYear = latin(p.value).length === 2;
      source += spelled === undefined || spelled.size === 0 ? String.raw`(\d+)` : String.raw`(\d+|${alternatives(spelled.keys())})`;
      if (spelled !== undefined && spelled.size > 0) as = 'either';
    } else if (words !== undefined) {
      senses.set(p.type, words);
      source += `(${alternatives(words.keys())})`;
    } else if (spelled !== undefined && spelled.size > 0) {
      source += `(${alternatives(spelled.keys())}|.+?)`;
      as = 'either';
    } else {
      source += '(.+?)';
    }
    groups.push({ field: p.type, as });
  }
  const pattern = new RegExp(`^${source}$`, 'u');
  const read = (text: string): Captured | undefined => {
    const m = pattern.exec(fold(text));
    if (!m) return undefined;
    const numbers = new Map<string, number>();
    const words = new Map<string, string>();
    for (const [i, { field, as }] of groups.entries()) {
      const run = m[i + 1]!;
      const n = as === 'word' ? undefined : /^\d+$/.test(run) ? Number(run) : spellings.get(wordKey(run));
      if (field === 'fractionalSecond' && as === 'number') {
        if (/[1-9]/.test(run.slice(3))) return undefined;
        numbers.set(field, Number(run.slice(0, 3).padEnd(3, '0')));
      } else if (n !== undefined) numbers.set(field, n);
      else words.set(field, wordKey(run));
    }
    return { numbers, words };
  };
  const writes = (ms: number, shown: Captured): boolean => {
    const own = read(f.format(ms));
    return own !== undefined && [...shown.numbers].every(([field, n]) => own.numbers.get(field) === n)
      && [...shown.words].every(([field, word]) => own.words.get(field) === word);
  };
  const zoneNameAt = (ms: number): string | undefined => {
    if (!inReach(ms)) return undefined;
    const name = f.formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value;
    return name === undefined ? undefined : wordKey(fold(name));
  };
  const dated = groups.some(({ field }) => DATE_FIELDS.has(field));
  const own = gregorian || !dated ? undefined : calendarOf(calendar, (ms) => (inReach(ms) ? read(utc.format(ms)) : undefined));
  return { read, writes, zoneNameAt, senses, twoDigitYear, calendar: own };
}

const wordKey = (run: string): string => run.replace(/\s+/g, ' ');

/**
 * `text` in the capitals `locale` writes, which match however it was typed: Greek capitals drop their accents, and
 * final sigma has none of its own. A Turkish İ and I are one, since a keyboard for another language types only I.
 */
const oneCase = (text: string, locale: string): string => text.toLocaleUpperCase(locale).normalize('NFC').replace(/\u0130/g, 'I');

/** `value` as a pattern matching it literally, any run of space in it matching any run of space or none. */
function spaced(value: string): string {
  return value.split(/\s+/).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)).join(String.raw`\s*`);
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** The instants that between them write every word of a field, each with the value its word stands for there. */
const WORD_SAMPLES: ReadonlyMap<string, readonly (readonly [ms: number, value: number])[]> = new Map([
  ['month', range(12).map((i) => [Date.UTC(2026, i, 15, 12), i + 1] as const)],
  ['weekday', range(7).map((i) => [Date.UTC(2026, 0, 4 + i, 12), i] as const)],
  ['era', [[Date.UTC(-100, 0, 15, 12), 0], [Date.UTC(2026, 0, 15, 12), 1]] as const],
  // Noon has a word of its own, which 12:30 does not share.
  ['dayPeriod', range(48).map((i) => [Date.UTC(2026, 0, 15, 0, i * 30), i >> 1] as const)],
]);

/**
 * The instants that between them write every month word of a calendar other than the Gregorian. Its values are not the
 * month's. An era is read as any text, since a calendar can have hundreds; whether the date has it is checked when the
 * text is read.
 */
const CALENDAR_WORD_SAMPLES: typeof WORD_SAMPLES = new Map([
  ['month', MONTH_DAYS.map((day) => [noon(day), 0] as const)],
  ['weekday', WORD_SAMPLES.get('weekday')!],
  ['dayPeriod', WORD_SAMPLES.get('dayPeriod')!],
]);

/**
 * For a calendar other than the Gregorian, the years, months and days it spells rather than numbers, each to the
 * number it stands for where that is a year: Japanese writes an era's first year as 元, Hebrew every year in letters,
 * Chinese a leap month as 闰8. Read off 1 July and 31 December of each year near now, since an era's first year holds
 * the 31 December of the year it starts in, and off every month of sixty years. Undefined for another field.
 */
function spelledOf(utc: Intl.DateTimeFormat, type: string, calendar: string, fold: (s: string) => string): Map<string, number | undefined> | undefined {
  if (type !== 'year' && type !== 'month' && type !== 'day') return undefined;
  const numbered = new Intl.DateTimeFormat('en-US-u-nu-latn', { calendar, year: 'numeric', timeZone: 'UTC' });
  const samples = type === 'year'
    ? range(251).flatMap((i) => [Date.UTC(1850 + i, 6, 1, 12), Date.UTC(1850 + i, 11, 31, 12)])
    : type === 'month' ? CALENDAR_WORD_SAMPLES.get('month')!.map(([ms]) => ms) : [];
  const spelled = new Map<string, number | undefined>();
  for (const ms of samples) {
    const written = utc.formatToParts(ms).find((p) => p.type === type)?.value;
    if (written === undefined || /^\d+$/.test(fold(written))) continue;
    const n = type === 'year' ? Number(numbered.formatToParts(ms).find((p) => ['year', 'relatedYear'].includes(p.type))?.value) : NaN;
    spelled.set(wordKey(fold(written)), Number.isFinite(n) ? n : undefined);
  }
  return spelled;
}

/** The words `utc` writes for a field it spells out, to the values each stands for. */
function wordsOf(
  utc: Intl.DateTimeFormat, type: string, fold: (s: string) => string, table: typeof WORD_SAMPLES,
): Map<string, number[]> | undefined {
  const samples = table.get(type);
  if (samples === undefined) return undefined;
  const words = new Map<string, number[]>();
  for (const [ms, value] of samples) {
    const word = utc.formatToParts(ms).find((p) => p.type === type)?.value;
    if (word === undefined) continue;
    const key = wordKey(fold(word));
    words.set(key, [...words.get(key) ?? [], value]);
  }
  return words;
}
