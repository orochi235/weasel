import type { Quantity } from './quantity';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { unitTexts } from './catalog';
import { decimalPlaces, fixedTo } from './places';
import { MINUS_SIGN, signed } from './sign';

/**
 * Units — a tiny customizable unit system.
 *
 * The kit stores all coordinates as bare numbers in a single base unit
 * chosen by the consumer app. To make API call sites self-documenting,
 * the public surface accepts `UnitValue` — either a bare number (interpreted
 * as base units) or a `{ value, unit }` tag that's resolved against a
 * `UnitSystem` at the API boundary. Internals never see units.
 *
 * An entry is affine — `base = value * factor + offset` — so a scale that
 * puts zero somewhere else (degC against K) is expressible. Arithmetic
 * across units is `resolveUnitExpr`; a plane whose axes measure different
 * things resolves through `resolveAxes`.
 */

/** A unit name (e.g. `'in'`, `'ft'`, `'mm'`). Looked up in a `UnitSystem`. */
export type Unit = string;

/** What one unit is worth in base units: `base = value * factor + offset`. */
export interface UnitScale {
  factor: number;
  /** Where this unit puts zero, in base units. Absent is 0 — a pure scale. */
  offset?: number;
}

/** One unit's conversion. A bare number is the `{ factor }` shorthand. */
export type UnitEntry = number | UnitScale;

/** Conversion table mapping unit names to their scale against a base unit. */
export interface UnitSystem {
  /** Name of the base unit, e.g. 'in'. All conversions resolve to this. */
  base: Unit;
  /** How to reach base units from each unit. The base unit's entry is 1. */
  units: Record<Unit, UnitEntry>;
}

/** Unit names mapped to their conversions, as a {@link UnitSystem}'s `units` are. */
export type UnitTable = Record<string, UnitEntry>;

/**
 * `units` with every other text the unit catalog finds each of its units by:
 * `"` and `inch` wherever `in` is, `ft` wherever `'` is.
 */
export function withSpellings(units: Readonly<UnitTable>): Readonly<UnitTable> {
  const named = new Set(Object.keys(units));
  const added: [string, UnitEntry][] = [];
  for (const [known, entry] of Object.entries(units)) {
    for (const n of unitTexts(known)) {
      if (named.has(n)) continue;
      named.add(n);
      added.push([n, entry]);
    }
  }
  return added.length === 0 ? units : { ...units, ...Object.fromEntries(added) };
}

/**
 * One unit's scale, with the bare-number shorthand widened and the offset
 * defaulted — what every conversion in the kit reads. The unit may be named in
 * any spelling the catalog knows for one the system carries (`′` for `ft`).
 * Throws if the system does not carry the unit.
 */
export function unitScale(unitSystem: UnitSystem, unit: Unit): Required<UnitScale> {
  const entry = entryNamed(unitSystem.units, unit) ?? entryNamed(withSpellings(unitSystem.units), unit);
  if (entry === undefined) {
    const known = Object.keys(unitSystem.units).join(', ') || '(none)';
    throw new Error(
      `unknown unit '${unit}' (system base: '${unitSystem.base}', known units: ${known})`,
    );
  }
  return entryScale(entry);
}

/** The name `unitSystem` carries `unit` under: itself, or the name it is another catalog text of (`ft` for `′` or `foot`). */
export function systemNameOf(unitSystem: UnitSystem, unit: Unit): Unit | undefined {
  if (Object.hasOwn(unitSystem.units, unit)) return unit;
  return Object.keys(unitSystem.units).find((known) => unitTexts(known).includes(unit));
}

function entryNamed(units: Readonly<UnitTable>, unit: Unit): UnitEntry | undefined {
  return Object.hasOwn(units, unit) ? units[unit] : undefined;
}

/** An entry's scale, with the bare-number shorthand widened and the offset defaulted. */
export function entryScale(entry: UnitEntry): Required<UnitScale> {
  return typeof entry === 'number'
    ? { factor: entry, offset: 0 }
    : { factor: entry.factor, offset: entry.offset ?? 0 };
}

const BASE_SCALE = { factor: 1, offset: 0 };

export function addDecimals(a: number, b: number): number {
  if (b === 0) return a;
  return fixedTo(a + b, Math.max(decimalPlaces(a), decimalPlaces(b)), a, b);
}

/** `n` times `factor`, divided by the reciprocal below 1 where it is finite: 12 * 0.1 is 1.2000000000000002, 12 / 10
 *  is 1.2. Every reading of a value in a unit smaller than its base scales by this, so a typed `12mm` and a tagged one
 *  are the same number. */
export function scaledBy(n: number, factor: number): number {
  const reciprocal = 1 / factor;
  return factor < 1 && Number.isFinite(reciprocal) ? n / reciprocal : n * factor;
}

/** Carry a value between affine scales with their offsets canceled first. */
export function convertUnitValue(value: number, from: Required<UnitScale>, to: Required<UnitScale>): number {
  const offset = addDecimals(from.offset, -to.offset) / to.factor;
  const scaled = from.factor === to.factor ? value : scaledBy(value, from.factor) / to.factor;
  return addDecimals(scaled, offset);
}

/** Value at a unit-aware API boundary: bare number (in base units) or `{ value, unit }` tag. */
export type UnitValue = number | { value: number; unit: Unit };

/**
 * Resolve a UnitValue to a number in base units.
 *  - bare number, or a quantity tagged with no unit: its value, as base
 *  - tagged: looks up factor; throws if unit not in unit system
 */
export function resolveUnit(v: UnitValue | Quantity, unitSystem?: UnitSystem): number {
  if (typeof v === 'number') return v;
  if (v.unit === undefined) return v.value;
  if (!unitSystem) {
    throw new Error(
      `resolveUnit: tagged value { value: ${v.value}, unit: '${v.unit}' } requires a UnitSystem`,
    );
  }
  return convertUnitValue(v.value, scaleOrThrow('resolveUnit', unitSystem, v.unit), BASE_SCALE);
}

/** {@link resolveUnit} for a length or a difference: scaled by the unit's factor, its offset left out. */
export function resolveUnitLength(v: UnitValue | Quantity, unitSystem?: UnitSystem): number {
  if (typeof v === 'number') return v;
  if (v.unit === undefined) return v.value;
  if (!unitSystem) {
    throw new Error(`resolveUnitLength: tagged value { value: ${v.value}, unit: '${v.unit}' } requires a UnitSystem`);
  }
  const { factor } = scaleOrThrow('resolveUnitLength', unitSystem, v.unit);
  return convertUnitValue(v.value, { factor, offset: 0 }, BASE_SCALE);
}

/** How {@link formatUnit} writes a value. */
export interface FormatUnitOptions {
  /** Decimal places. Default 2. */
  places?: number;
  /** End with the unit's name. Default true. */
  suffix?: boolean;
  /** Keep trailing zeros, so every value shows `places` places. Default false. */
  pad?: boolean;
}

/**
 * Format a base-unit number as a string in the named display unit.
 *  e.g. formatUnit(36, 'ft', IMPERIAL_INCHES) => '3ft'
 *  Trailing zeros are trimmed unless `pad` is set. A negative is written with
 *  {@link MINUS_SIGN}, as the `unit` display kind writes one.
 */
export function formatUnit(
  baseValue: number,
  displayUnit: Unit,
  unitSystem: UnitSystem,
  opts?: FormatUnitOptions,
): string {
  const scale = scaleOrThrow('formatUnit', unitSystem, displayUnit);
  const places = opts?.places ?? 2;
  if (!Number.isInteger(places) || places < 0 || places > 100) {
    throw new RangeError(`formatUnit: places must be a whole number from 0 to 100, not ${places}`);
  }
  // An infinity stands alone, as the `unit` kind writes one: no unit rides along.
  const value = convertUnitValue(baseValue, BASE_SCALE, scale);
  if (!Number.isFinite(value)) return Number.isNaN(value) ? 'NaN' : value > 0 ? '∞' : `${MINUS_SIGN}∞`;
  const suffix = opts?.suffix ?? true;
  let s = Math.abs(value) >= 1e21 ? String(value) : new Intl.NumberFormat('en-US', {
    useGrouping: false,
    maximumFractionDigits: places,
    minimumFractionDigits: opts?.pad ? places : 0,
  }).format(value);
  if (s.startsWith('-') && Number(s) === 0) s = s.slice(1);
  s = signed(s);
  return suffix ? `${s}${displayUnit}` : s;
}

/** One of something for each axis of a plane. */
export interface PerAxis<T> {
  x: T;
  y: T;
}

/** A plane's units: one system for both axes, or one each — a chart whose x
 *  is time and whose y is a value. */
export type PlaneUnits = UnitSystem | PerAxis<UnitSystem>;

/** A measure on a plane: one value for both axes, or one each. */
export type PlaneValue = UnitValue | Quantity | PerAxis<UnitValue | Quantity>;

/** The unit system `units` gives one axis. */
export function axisUnits(units: PlaneUnits | undefined, axis: 'x' | 'y'): UnitSystem | undefined {
  return units === undefined || 'base' in units ? units : units[axis];
}

/** `v` in base units on each axis, every axis resolved against its own system. */
export function resolveAxes(v: PlaneValue, units?: PlaneUnits): PerAxis<number> {
  const perAxis = typeof v === 'object' && 'x' in v;
  const on = (axis: 'x' | 'y'): number => {
    try {
      return resolveUnit(perAxis ? v[axis] : v, axisUnits(units, axis));
    } catch (e) {
      throw new Error(`${axis} axis: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  return { x: on('x'), y: on('y') };
}

/** A base-unit point as text, each axis in its own display unit. */
export function formatAxes(
  base: PerAxis<number>,
  display: Unit | PerAxis<Unit>,
  units: PlaneUnits,
  opts?: FormatUnitOptions,
): PerAxis<string> {
  const on = (axis: 'x' | 'y'): string =>
    formatUnit(base[axis], typeof display === 'string' ? display : display[axis], axisUnits(units, axis)!, opts);
  return { x: on('x'), y: on('y') };
}

/** `unitScale`, with the caller's name in front of the message. */
function scaleOrThrow(caller: string, unitSystem: UnitSystem, unit: Unit): Required<UnitScale> {
  try {
    return unitScale(unitSystem, unit);
  } catch (e) {
    throw new Error(`${caller}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Imperial unit system with base 'in'. */
export const IMPERIAL_INCHES: UnitSystem = {
  base: 'in',
  units: { in: 1, ft: 12, yd: 36, mi: 63360 },
};

/** Metric unit system with base 'mm'. */
export const METRIC_MM: UnitSystem = {
  base: 'mm',
  units: { mm: 1, cm: 10, m: 1000, km: 1_000_000 },
};

/** Angle unit system with base 'rad'. */
export const ANGLE_RADIANS: UnitSystem = {
  base: 'rad',
  units: { rad: 1, deg: DEG_TO_RAD, turn: Math.PI * 2 },
};

/** Pixel unit system — sole unit is the base. */
export const PIXELS: UnitSystem = {
  base: 'px',
  units: { px: 1 },
};
