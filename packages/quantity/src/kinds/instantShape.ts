import { latinDigits } from '../number';

/** The fields a text holds, by name: the numbers, and the words lowercased with each run of space as one. */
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
  /** The zone's name at `ms`, as {@link Captured} holds it. */
  zoneNameAt(ms: number): string | undefined;
  /** For a month, weekday or era written as a word, each word to the values it can stand for. */
  senses: ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>;
  twoDigitYear: boolean;
}

const SAMPLE = Date.UTC(2026, 10, 26, 14, 32, 45, 678);
const NUMERIC = new Set(['year', 'month', 'day', 'hour', 'minute', 'second', 'fractionalSecond']);

/** How `fields` write an instant in `locale` and `timeZone`, read off samples. Undefined for a calendar other than
 *  the Gregorian, whose years and months this does not count. */
export function shapeOf(locale: string, fields: Intl.DateTimeFormatOptions, timeZone: string): Shape | undefined {
  const f = new Intl.DateTimeFormat(locale, { ...fields, timeZone });
  const { calendar, numberingSystem } = f.resolvedOptions();
  if (calendar !== 'gregory' && calendar !== 'iso8601') return undefined;
  const utc = new Intl.DateTimeFormat(locale, { ...fields, timeZone: 'UTC' });
  const written = new Intl.Locale(locale, { numberingSystem }).toString();
  // The display's own digits, which its fields may name, and the locale's, which its keyboard types.
  const latin = (s: string) => latinDigits(latinDigits(s, written), locale);
  const groups: { field: string; numeric: boolean }[] = [];
  const senses = new Map<string, ReadonlyMap<string, readonly number[]>>();
  let source = '';
  let twoDigitYear = false;
  for (const p of f.formatToParts(SAMPLE)) {
    if (p.type === 'literal') {
      source += spaced(latin(p.value));
      continue;
    }
    const numeric = NUMERIC.has(p.type) && /^\d+$/.test(latin(p.value));
    const words = numeric ? undefined : wordsOf(utc, p.type, latin);
    if (numeric) {
      if (p.type === 'year') twoDigitYear = latin(p.value).length === 2;
      source += String.raw`(\d+)`;
    } else if (words !== undefined) {
      senses.set(p.type, words);
      source += `(${[...words.keys()].sort((a, b) => b.length - a.length).map(spaced).join('|')})`;
    } else {
      source += '(.+?)';
    }
    groups.push({ field: p.type, numeric });
  }
  const pattern = new RegExp(`^${source}$`, 'iu');
  const read = (text: string): Captured | undefined => {
    const m = pattern.exec(latin(text));
    if (!m) return undefined;
    const numbers = new Map<string, number>();
    const words = new Map<string, string>();
    for (const [i, { field, numeric }] of groups.entries()) {
      const run = m[i + 1]!;
      if (numeric) numbers.set(field, field === 'fractionalSecond' ? Number(run.slice(0, 3).padEnd(3, '0')) : Number(run));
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
    const name = f.formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value;
    return name === undefined ? undefined : wordKey(latin(name));
  };
  return { read, writes, zoneNameAt, senses, twoDigitYear };
}

const wordKey = (run: string): string => run.toLowerCase().replace(/\s+/g, ' ');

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

/** The words `utc` writes for a field it spells out, to the values each stands for. */
function wordsOf(utc: Intl.DateTimeFormat, type: string, latin: (s: string) => string): Map<string, number[]> | undefined {
  const samples = WORD_SAMPLES.get(type);
  if (samples === undefined) return undefined;
  const words = new Map<string, number[]>();
  for (const [ms, value] of samples) {
    const word = utc.formatToParts(ms).find((p) => p.type === type)?.value;
    if (word === undefined) continue;
    const key = wordKey(latin(word));
    words.set(key, [...words.get(key) ?? [], value]);
  }
  return words;
}
