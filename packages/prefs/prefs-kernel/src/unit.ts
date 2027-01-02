// A number leaf's display unit: the stored value stays canonical (radians, millimeters), and a UI converts
// at its edge. A unit is data where the conversion is linear, and a pair of functions where it is not.

import { setOwn } from '@weasel-js/registry';
import { decimalPlaces, formatLinear, roundLinear, withMinusSign } from './numbers';

/** What one unit is worth in base units: `base = value * factor + offset`. */
export interface PrefUnitScale {
  factor: number;
  /** Where this unit puts zero, in base units. Absent is 0, a pure scale. */
  offset?: number;
}

/** One unit's conversion. A bare number is the `{ factor }` shorthand. */
export type PrefUnitEntry = number | PrefUnitScale;

/** Units by name, each with its scale against a base unit. */
export interface PrefUnitSystem {
  /** The unit all others convert to. Its own entry is 1. */
  base: string;
  units: Record<string, PrefUnitEntry>;
}

/** Finds a unit in a system: {@link prefUnit}'s own takes the exact name, and one that knows other spellings may be given. */
export type PrefUnitScaleOf = (system: PrefUnitSystem, unit: string) => Required<PrefUnitScale>;

const scaleNamed: PrefUnitScaleOf = (system, unit) => {
  const entry = Object.hasOwn(system.units, unit) ? system.units[unit] : undefined;
  if (entry === undefined) {
    const known = Object.keys(system.units).join(', ') || '(none)';
    throw new Error(`unknown unit '${unit}' (system base: '${system.base}', known units: ${known})`);
  }
  return typeof entry === 'number' ? { factor: entry, offset: 0 } : { factor: entry.factor, offset: entry.offset ?? 0 };
};

/** What both forms of a unit say about the text around the number. */
export interface PrefUnitText {
  /** The unit shown after the input. {@link resolvePrefUnit} may be given a catalog to write it by. */
  suffix?: string;
  /** Show the unit's compact form, where it has one: `″` for `in`. */
  compact?: boolean;
  /** Suffixes a person may type, each mapped to the scale that turns a
   *  number in that unit into a display number: `{ mm: 0.1, cm: 1 }` for a
   *  field showing centimeters. A unit that disagrees with the display unit
   *  about zero carries an `offset` as well. */
  accepts?: Readonly<Record<string, PrefUnitEntry>>;
}

/**
 * A display unit as data, for a conversion that is linear: `stored = display * scale + offset`, the direction a
 * `PrefUnitEntry` runs toward its base, so `scale` is what one display unit is worth in stored units. Degrees shown
 * over radians stored is `{ suffix: '°', scale: Math.PI / 180 }`, and `{ scale: 1 }` changes nothing. Being data,
 * it is written to JSON, printed in a schema literal, and edited in `PrefSchemaEditor` like any other attribute.
 */
export interface PrefLinearUnit extends PrefUnitText {
  /** Stored units per display unit. Never 0. */
  scale: number;
  /** The stored value a display of 0 stands for. Absent is 0. */
  offset?: number;
  /** Decimal places the shown value is rounded and padded to, so `1.5` at 2 shows `1.50`, read as a whole number from
   *  0 to 100. Absent, the value
   *  shows unrounded and formats to two places, trailing zeros trimmed.
   *  What is typed is stored unrounded either way: a decimal typed at a decimal `scale` is stored as the
   *  decimal the two multiply to, without the dust of multiplying them in binary. */
  places?: number;
}

/** A display unit as code, for a conversion that is not linear. It cannot be written to JSON or edited as data. */
export interface PrefFunctionUnit extends PrefUnitText {
  toDisplay: (stored: number) => number;
  fromDisplay: (display: number) => number;
  /** The stored value as display text, suffix included. */
  format?: (stored: number) => string;
}

/** Display-unit conversion for number leaves whose stored value uses a
 *  canonical unit the user shouldn't see (e.g. radians stored, degrees
 *  shown). Read one through {@link resolvePrefUnit}, which answers for both forms. */
export type PrefNumberUnit = PrefLinearUnit | PrefFunctionUnit;

/** A unit of either form as the functions that convert and format with it. Its `suffix` is the text a field
 *  shows. */
export interface ResolvedPrefUnit extends PrefFunctionUnit {
  format: (stored: number) => string;
  /** The decimal places `toDisplay` rounds to, where the unit fixes them. */
  places?: number;
  /** `toDisplay` before any rounding to `places`. */
  toDisplayExact: (stored: number) => number;
}

/** What a unit leaf's field reads as typed text: its `accepts` table, and its
 *  `suffix` as the display unit itself, over any entry of `accepts` by that name. */
export function prefUnitAccepts(unit: PrefNumberUnit): Readonly<Record<string, PrefUnitEntry>> {
  return unit.suffix === undefined ? { ...unit.accepts } : { ...unit.accepts, [unit.suffix]: 1 };
}

/** Whether `unit` is the data form, and so can be written out and edited. */
export function isPrefLinearUnit(unit: PrefNumberUnit): unit is PrefLinearUnit {
  return typeof (unit as PrefFunctionUnit).toDisplay !== 'function';
}

/** The most places a number is shown to: what `toFixed` and `Intl` take. */
const MOST_PLACES = 100;

/** Beyond this many places a number is not a decimal someone wrote, and the product is left as computed. */
const DECIMAL_PLACES = 12;

/**
 * `shown * scale + offset` as the decimal it is, where all three are short decimals: 33.3 at a scale of 0.01
 * is 0.333, where the product computed in binary is 0.33299999999999996. Nothing is rounded away: the places
 * kept are every place the exact answer has.
 */
function storedOf(shown: number, scale: number, offset: number): number {
  const raw = shown * scale + offset;
  if (!Number.isFinite(raw)) return raw;
  const places = Math.max(decimalPlaces(shown) + decimalPlaces(scale), decimalPlaces(offset));
  if (places > DECIMAL_PLACES) return raw;
  // Worked in integers, since the binary product can lose the answer's places to the offset's cancellation.
  const [s, sAt] = wholeOf(shown);
  const [k, kAt] = wholeOf(scale);
  const [o, oAt] = wholeOf(offset);
  const at = Math.max(sAt + kAt, oAt);
  const sum = s * k * 10n ** BigInt(at - sAt - kAt) + o * 10n ** BigInt(at - oAt);
  return Number(`${sum}e-${at}`);
}

/** A finite `n` as the whole number it is over a power of ten, by the shortest text that reads as it: 1.25 is
 *  `[125n, 2]`. */
function wholeOf(n: number): [whole: bigint, places: number] {
  const text = String(n);
  const e = text.indexOf('e');
  const mantissa = e < 0 ? text : text.slice(0, e);
  const dot = mantissa.indexOf('.');
  const places = (dot < 0 ? 0 : mantissa.length - dot - 1) - (e < 0 ? 0 : Number(text.slice(e + 1)));
  const whole = BigInt(dot < 0 ? mantissa : mantissa.slice(0, dot) + mantissa.slice(dot + 1));
  return places < 0 ? [whole * 10n ** BigInt(-places), 0] : [whole, places];
}

/** `fn`, a method of `unit`, called on `unit` however it is called: the unit as declared, whose `suffix` is the one it
 *  wrote, and not the resolved copy. Binding leaves an arrow function as it was. */
const methodOf = <F extends (n: number) => unknown>(unit: PrefFunctionUnit, fn: F): F => fn.bind(unit) as F;

/** How a unit's `suffix` is written, in its compact form where `compact` asks for one. */
export type PrefUnitSymbolOf = (suffix: string, compact: boolean) => string;

/** How to convert and format with `unit`, whichever form it was written in. Its suffix shows as `symbolOf` writes it, else as given. */
export function resolvePrefUnit(unit: PrefNumberUnit, symbolOf?: PrefUnitSymbolOf): ResolvedPrefUnit {
  const suffix = unit.suffix === undefined || symbolOf === undefined ? unit.suffix : symbolOf(unit.suffix, unit.compact === true);
  if (!isPrefLinearUnit(unit)) {
    const toDisplay = methodOf(unit, unit.toDisplay);
    const format = unit.format === undefined ? undefined : methodOf(unit, unit.format);
    return {
      ...unit,
      ...(suffix === undefined ? {} : { suffix }),
      ...(unit.compact === undefined ? {} : { compact: unit.compact }),
      ...(unit.accepts === undefined ? {} : { accepts: unit.accepts }),
      toDisplay,
      fromDisplay: methodOf(unit, unit.fromDisplay),
      toDisplayExact: toDisplay,
      format: format ?? ((stored) => `${withMinusSign(String(toDisplay(stored)))}${suffix ?? ''}`),
    };
  }
  const { scale, offset = 0, accepts } = unit;
  const places = unit.places === undefined ? undefined : Math.min(MOST_PLACES, Math.max(0, Math.trunc(unit.places)));
  const toDisplayExact = (stored: number): number => (stored - offset) / scale;
  return {
    toDisplay: (stored) => {
      // Rounded as `format` rounds, so a field's number and its text agree at a tie such as 1.005.
      return places === undefined ? toDisplayExact(stored) : roundLinear(stored, scale, offset, places);
    },
    toDisplayExact,
    fromDisplay: (shown) => storedOf(shown, scale, offset),
    format: (stored) => `${formatLinear(stored, scale, offset, places ?? 2, places !== undefined)}${suffix ?? ''}`,
    ...(places === undefined ? {} : { places }),
    ...(suffix === undefined ? {} : { suffix }),
    ...(accepts === undefined ? {} : { accepts }),
  };
}

/**
 * A display unit built from a {@link PrefUnitSystem}: values are stored in the
 * system's base and shown in `display`, rounded to `places` decimal places when
 * given, and every unit in the system is accepted as typed text. `suffix`
 * defaults to the unit's name and is accepted too, as the display unit even where a unit of the system has that name. Every unit of a system is
 * linear, so what comes back is data.
 */
export function prefUnit(
  system: PrefUnitSystem,
  display: string,
  opts?: { places?: number; suffix?: string; compact?: boolean },
  scaleOf: PrefUnitScaleOf = scaleNamed,
): PrefLinearUnit {
  let self: Required<PrefUnitScale>;
  try {
    self = scaleOf(system, display);
  } catch (e) {
    throw new Error(`prefUnit: ${e instanceof Error ? e.message : String(e)}`);
  }
  const suffix = opts?.suffix ?? display;
  const accepts: Record<string, PrefUnitEntry> = { [suffix]: 1 };
  for (const name of Object.keys(system.units)) {
    // The suffix names the display unit itself, whatever the system calls by that name.
    if (name === suffix) continue;
    const other = scaleOf(system, name);
    // A number typed in `name` reaches display units through base:
    // `(n * factor + offset - self.offset) / self.factor`.
    const factor = other.factor / self.factor;
    const offset = (other.offset - self.offset) / self.factor;
    setOwn(accepts, name, offset === 0 ? factor : { factor, offset });
  }
  return {
    suffix,
    scale: self.factor,
    ...(self.offset === 0 ? {} : { offset: self.offset }),
    accepts,
    ...(opts?.places === undefined ? {} : { places: opts.places }),
    ...(opts?.compact ? { compact: true } : {}),
  };
}

/** A length stored and shown in CSS pixels: what a leaf keyed `…Px` carries, a brush radius or a click's reach
 *  measured on screen rather than in world units. */
export const PX_UNIT: PrefLinearUnit = { scale: 1, suffix: 'px' };
