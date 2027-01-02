import { getOwn } from '@weasel-js/registry';
import { intlParts, numberPart, plural, spokenSign, textOf, type DisplayKind, type Part } from '../kind';
import { catalogUnit, unitNamed, unitSymbol, type CatalogUnit } from '../catalog';
import { roundToPlaces, timesWhole } from '../places';
import { remembered } from '../memo';
import { latinDigits, parseNumberIn, type UnitTable } from '../number';

/**
 * `value` in the unit `name` read aloud: through `Intl` where the catalog gives
 * the unit an `Intl` name and no `spoken` names override it, else the number
 * and the unit's singular or plural name, else its symbol.
 */
export function speakUnit(
  value: number,
  name: string | undefined,
  locale: string,
  options: SpeakOptions = {},
): string {
  if (name === undefined) return speakAs(value, undefined, undefined, locale, options);
  return speakAs(value, catalogUnit(name), unitSymbol(name).text, locale, options);
}

/** How {@link speakUnit} reads a value. */
export interface SpeakOptions {
  /** The most decimal places read, 2 by default. */
  places?: number;
  /** Whether the number is grouped, as in `1,200`. */
  grouping?: boolean;
  /** Singular and plural names to read in place of the catalog's. */
  spoken?: readonly [string, string];
}

/** {@link speakUnit} for a unit already found, `text` its word where it has no spoken name. */
export function speakAs(
  value: number,
  u: CatalogUnit | undefined,
  text: string | undefined,
  locale: string,
  options: SpeakOptions = {},
): string {
  const { places = 2, grouping = false, spoken } = options;
  if (u?.intl !== undefined && spoken === undefined) {
    return spokenSign(
      textOf(intlParts(value, locale, { style: 'unit', unit: u.intl, unitDisplay: 'long', maximumFractionDigits: places, useGrouping: grouping })),
      locale,
    );
  }
  const number = numberPart(value, locale, { maximumFractionDigits: places, useGrouping: grouping }).value;
  const names = spoken ?? u?.spoken;
  const word = names ? plural(Math.abs(parseNumberIn(number, undefined, locale)), locale, names[0], names[1]) : text;
  return spokenSign(word ? `${number} ${word}` : number, locale);
}

/**
 * A number with its unit: `12mm`, spoken `12 millimeters`. The unit is the
 * display's, else the one the value is tagged with, and is written as the
 * unit catalog writes it: `deg` shows `°`, and `compact` asks for a unit's
 * short form, `″` for `in`. A unit whose symbol attaches is never spaced.
 * `accepts` is what a person may type, each unit mapped to its conversion
 * into the shown one; compound text such as `5ft 3in` reads when every
 * term's unit is accepted, under any spelling the catalog knows.
 */
export type UnitDisplay = {
  kind: 'unit';
  unit?: string;
  /** Most decimals, trailing zeros dropped. Default 2. */
  places?: number;
  /** A space between number and a unit that does not attach. Default false. */
  space?: boolean;
  /** The unit's compact form, where it has one. Default false. */
  compact?: boolean;
  accepts?: UnitTable;
  /** Singular and plural names, in place of the catalog's. */
  spoken?: readonly [string, string];
};

/** A {@link UnitDisplay} in `name`. With no name, the unit comes from the value's tag. */
export function unit(name?: string, options: Omit<UnitDisplay, 'kind' | 'unit'> = {}): UnitDisplay {
  return name === undefined ? { kind: 'unit', ...options } : { kind: 'unit', unit: name, ...options };
}

/** The built-in `unit` kind, to spread into a `registerDisplayKind` replacement. */
export const unitKind: DisplayKind<UnitDisplay> = {
  kind: 'unit',
  format: (value, d, ctx) => {
    const parts: Part[] = [numberPart(value, ctx.locale, { maximumFractionDigits: d.places ?? 2, useGrouping: false })];
    const name = d.unit ?? ctx.unit;
    if (name) {
      const shown = unitSymbol(name, { compact: d.compact });
      if (d.space && !shown.attaches) parts.push({ type: 'literal', value: ' ' });
      parts.push({ type: 'unit', value: shown.text, unit: catalogUnit(name)?.name ?? name });
    }
    return parts;
  },
  speak: (value, d, ctx) => speakUnit(value, d.unit ?? ctx.unit, ctx.locale, { places: d.places, spoken: d.spoken }),
  parse: (text, d, ctx) => {
    const name = d.unit ?? ctx.unit;
    return parseNumberIn(text, name ? { [name]: 1, ...d.accepts } : d.accepts, ctx.locale);
  },
};

/** Money in an ISO 4217 currency: `$12.50`, spoken `12.50 US dollars`. */
export type CurrencyDisplay = {
  kind: 'currency';
  currency: string;
  /** Fixed decimals. Defaults to the currency's own (2 for USD, 0 for JPY). */
  places?: number;
};

/** A {@link CurrencyDisplay} in the ISO 4217 currency `code`. */
export function currency(code: string, options: Omit<CurrencyDisplay, 'kind' | 'currency'> = {}): CurrencyDisplay {
  return { kind: 'currency', currency: code, ...options };
}

function currencyOptions(d: CurrencyDisplay): Intl.NumberFormatOptions {
  const options: Intl.NumberFormatOptions = { style: 'currency', currency: d.currency };
  if (d.places !== undefined) {
    options.minimumFractionDigits = d.places;
    options.maximumFractionDigits = d.places;
  }
  return options;
}

/** A mark a currency amount may carry, and whether it matches in any case: the ISO code does, a symbol does not. */
interface CurrencyMarker {
  text: string;
  anyCase: boolean;
}

const markerSets = new Map<string, readonly CurrencyMarker[]>();

/** What may mark an amount in `code`: its ISO code and its symbol in `locale` and in en-US, longest first. */
function currencyMarkers(code: string, locale: string): readonly CurrencyMarker[] {
  return remembered(markerSets, `${locale} ${code}`, () => {
    const iso = code.toUpperCase();
    const markers: CurrencyMarker[] = [{ text: iso, anyCase: true }];
    for (const tag of [locale, 'en-US']) {
      const parts = new Intl.NumberFormat(tag, { style: 'currency', currency: code }).formatToParts(1);
      const symbol = latinDigits(parts.find((part) => part.type === 'currency')?.value ?? '', locale).trim();
      if (symbol !== '' && !markers.some((m) => m.text === symbol)) markers.push({ text: symbol, anyCase: false });
    }
    // Longest first, so `A$` is matched whole before its `$` is.
    return markers.sort((a, b) => b.text.length - a.text.length);
  });
}

const marks = (text: string, at: number, m: CurrencyMarker): boolean => {
  if (at < 0) return false;
  const piece = text.slice(at, at + m.text.length);
  return piece.length === m.text.length && (m.anyCase ? piece.toUpperCase() === m.text : piece === m.text);
};

function parseCurrency(text: string, d: CurrencyDisplay, locale: string): number {
  const amount = latinDigits(text, locale).trim();
  const read = (number: string) => parseNumberIn(number, undefined, locale, currencyOptions(d));
  const sign = /^[+−-]/u.exec(amount)?.[0] ?? '';
  const unsigned = amount.slice(sign.length).trimStart();
  for (const marker of currencyMarkers(d.currency, locale)) {
    if (marks(unsigned, 0, marker)) {
      const number = unsigned.slice(marker.text.length).trimStart();
      if (sign && /^[+−-]/u.test(number)) return Number.NaN;
      return read(sign + number);
    }
    if (marks(amount, amount.length - marker.text.length, marker)) return read(amount.slice(0, -marker.text.length));
  }
  return read(amount);
}

/** The built-in `currency` kind, to spread into a `registerDisplayKind` replacement. */
export const currencyKind: DisplayKind<CurrencyDisplay> = {
  kind: 'currency',
  format: (value, d, ctx) => intlParts(value, ctx.locale, currencyOptions(d)),
  speak: (value, d, ctx) =>
    spokenSign(textOf(intlParts(value, ctx.locale, { ...currencyOptions(d), currencyDisplay: 'name' })), ctx.locale),
  parse: (text, d, ctx) => parseCurrency(text, d, ctx.locale),
};

const DECIMAL_BYTES = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'] as const;
const BINARY_BYTES = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] as const;
/** The catalog's names for the units above, each at the place of its symbol. */
const DECIMAL_BYTE_NAMES = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const;
const BINARY_BYTE_NAMES = ['byte', 'kibibyte', 'mebibyte', 'gibibyte', 'tebibyte', 'pebibyte'] as const;

/** A byte count in the largest unit that keeps it at or above 1: `1.2 MB`,
 *  spoken `1.2 megabytes`. `base: 1024` uses `KiB`, `MiB`, … The value counts bytes, or the byte unit it is
 *  tagged with (`kB`, `MiB`). */
export type BytesDisplay = {
  kind: 'bytes';
  /** Default 1000. */
  base?: 1000 | 1024;
  /** Most decimals. Default 1, and whole bytes below a kilobyte. */
  places?: number;
};

/** A {@link BytesDisplay}. */
export function bytes(options: Omit<BytesDisplay, 'kind'> = {}): BytesDisplay {
  return { kind: 'bytes', ...options };
}

function byteScale(d: BytesDisplay, value: number, unit: string | undefined): { scaled: number; step: number; places: number } {
  const base = d.base ?? 1000;
  const last = DECIMAL_BYTES.length - 1;
  const placesAt = (step: number): number => d.places ?? (step === 0 ? 0 : 1);
  let step = 0;
  let scaled = timesWhole(value, bytesPer(unit));
  while (Math.abs(scaled) >= base && step < last) {
    scaled /= base;
    step++;
  }
  // 999,999 B is 999.999 kB, which shows as 1,000 kB: a megabyte.
  if (step < last && Math.abs(roundToPlaces(scaled, placesAt(step))) >= base) {
    scaled /= base;
    step++;
  }
  return { scaled, step, places: placesAt(step) };
}

const BYTE_UNITS: Readonly<Record<string, number>> = Object.fromEntries([
  ...DECIMAL_BYTES.map((u, i) => [u, 1000 ** i] as const),
  ['KB', 1000],
  ...BINARY_BYTES.slice(1).map((u, i) => [u, 1024 ** (i + 1)] as const),
]);

/** Bytes in one of each byte unit, by the name the catalog has it under. */
const BYTES_BY_NAME: Readonly<Record<string, number>> = Object.fromEntries([
  ...DECIMAL_BYTE_NAMES.map((name, i) => [name, 1000 ** i] as const),
  ...BINARY_BYTE_NAMES.slice(1).map((name, i) => [name, 1024 ** (i + 1)] as const),
]);

/** Bytes in one `unit`, a byte unit in any text the catalog finds it by: a value tagged `MB` or `megabyte` counts
 *  millions. Untagged, or in a unit that is not a byte unit, 1. */
function bytesPer(unit: string | undefined): number {
  if (unit === undefined) return 1;
  const symbol = getOwn(BYTE_UNITS, unit);
  if (symbol !== undefined) return symbol;
  const u = catalogUnit(unit);
  return (u && getOwn(BYTES_BY_NAME, u.name)) ?? 1;
}

function byteTerms(): UnitTable {
  const terms = new Map(Object.entries(BYTE_UNITS));
  for (const name of Object.keys(BYTES_BY_NAME)) {
    const u = unitNamed(name);
    if (u === undefined) continue;
    for (const key of [u.name, u.symbol.text, u.compact?.text, ...u.symbol.aliases, ...(u.compact?.aliases ?? [])]) {
      if (key !== undefined && catalogUnit(key) === u && !terms.has(key)) terms.set(key, bytesPer(key));
    }
  }
  return Object.fromEntries(terms);
}

/** The built-in `bytes` kind, to spread into a `registerDisplayKind` replacement. */
export const bytesKind: DisplayKind<BytesDisplay> = {
  kind: 'bytes',
  untaggedUnit: 'B',
  format: (tagged, d, ctx) => {
    const { scaled, step, places } = byteScale(d, tagged, ctx.unit);
    const units = d.base === 1024 ? BINARY_BYTES : DECIMAL_BYTES;
    return [
      numberPart(scaled, ctx.locale, { maximumFractionDigits: places }),
      { type: 'literal', value: ' ' },
      { type: 'unit', value: units[step]!, unit: (d.base === 1024 ? BINARY_BYTE_NAMES : DECIMAL_BYTE_NAMES)[step]! },
    ];
  },
  speak: (tagged, d, ctx) => {
    const { scaled, step, places } = byteScale(d, tagged, ctx.unit);
    const name = (d.base === 1024 ? BINARY_BYTE_NAMES : DECIMAL_BYTE_NAMES)[step]!;
    return speakAs(scaled, unitNamed(name), name, ctx.locale, { places, grouping: true });
  },
  parse: (text, _d, ctx) => parseNumberIn(text, byteTerms(), ctx.locale, undefined, false) / bytesPer(ctx.unit),
};
