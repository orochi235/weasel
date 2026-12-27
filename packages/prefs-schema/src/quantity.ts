// The quantity leaf: a number kept in the unit it was given in.

import type { PrefValueBase } from '@weasel-js/prefs-kernel';
import {
  amount, convertUnitValue, entryScale, resolveUnit, systemNameOf, unitOf, unitScale,
  type Display, type Quantity, type UnitEntry, type UnitScale, type UnitSystem, type UnitTable,
} from '@weasel-js/quantity';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import { prefUnit } from './unit';

/**
 * A pref whose value is a number with its unit, `{ value: 12, unit: 'mm' }`, kept in the unit it was given in. A bare
 * number is in the base unit of `units`. A number leaf's `unit` is the other choice: it stores one canonical unit and
 * converts only what is shown.
 */
export interface PrefQuantity extends PrefValueBase<'quantity', Quantity> {
  /** The units the value may be held in. */
  units: UnitSystem;
  /** The least and the most it may be, in the base unit. */
  min?: number;
  max?: number;
  /** One step of the control, in the unit shown. */
  step?: number;
  /** How the number shows, where the value carries no display of its own. */
  display?: Display;
  /** What an empty field shows. */
  placeholder?: string;
}

/**
 * Whether `held` is a table every conversion can read both ways, which one declared as data need not be: each unit worth
 * a finite amount that is not nothing, and the base among them, worth exactly 1.
 */
export function isUnitSystem(held: unknown): held is UnitSystem {
  if (!isPlainObject(held) || typeof held.base !== 'string' || !isPlainObject(held.units)) return false;
  const { base, units } = held;
  if (!Object.values(units).every(isUnitEntry)) return false;
  const own = getOwn(units as UnitTable, base);
  if (own === undefined) return false;
  const { factor, offset } = entryScale(own);
  return factor === 1 && offset === 0;
}

function isUnitEntry(entry: unknown): entry is UnitEntry {
  if (typeof entry === 'number') return Number.isFinite(entry) && entry !== 0;
  if (!isPlainObject(entry)) return false;
  return Number.isFinite(entry.factor) && entry.factor !== 0 && (entry.offset === undefined || Number.isFinite(entry.offset));
}

/** What `held`, a value of `leaf`, is in the base unit; `undefined` for one that is no quantity of its units. */
function quantityInBase(leaf: PrefQuantity, held: unknown): number | undefined {
  if (typeof held === 'number') return Number.isFinite(held) ? held : undefined;
  if (!isPlainObject(held) || typeof held.value !== 'number' || !Number.isFinite(held.value)) return undefined;
  if (held.unit !== undefined && typeof held.unit !== 'string') return undefined;
  try {
    const base = resolveUnit(held as unknown as Quantity, leaf.units);
    return Number.isFinite(base) ? base : undefined;
  } catch {
    return undefined;
  }
}

/** `base` held to the leaf's bounds. */
const bounded = (leaf: PrefQuantity, base: number): number => Math.max(leaf.min ?? -Infinity, Math.min(leaf.max ?? Infinity, base));

/** What `held` is in the base unit once held to the leaf's bounds, which is what a condition compares. */
export function quantityHeldInBase(leaf: PrefQuantity, held: unknown): number | undefined {
  const base = quantityInBase(leaf, held);
  return base === undefined ? undefined : bounded(leaf, base);
}

/** `held` as `leaf` reads it: held to its bounds, in its own unit; `undefined` for one that is no quantity of its units. */
export function quantityHeld(leaf: PrefQuantity, held: unknown): Quantity | undefined {
  const base = quantityInBase(leaf, held);
  if (base === undefined) return undefined;
  const within = bounded(leaf, base);
  if (within === base) return held as Quantity;
  if (typeof held === 'number') return within;
  const like = held as Exclude<Quantity, number>;
  const scale = scaleIn(leaf.units, like.unit);
  const value = nearestWithin(within, scale, within < base ? 'below' : 'above');
  const read = inBase(value, scale);
  // Bounds closer together than the unit's numbers may hold none of them, and then only the base unit fits.
  return Number.isFinite(value) && bounded(leaf, read) === read ? { ...like, value } : { ...like, value: within, unit: leaf.units.base };
}

/** What `held` reads as for `leaf`, held to its bounds: the default where it is no quantity of the leaf's units, and 0
 *  of the base unit where the default is none either, as one in a unit the table no longer has. */
export function prefQuantityHeld(leaf: PrefQuantity, held: unknown): Quantity {
  return quantityHeld(leaf, held) ?? quantityHeld(leaf, leaf.default) ?? bounded(leaf, 0);
}

type Scale = Required<UnitScale>;

const BASE: Scale = entryScale(1);

/** The scale of `unit` in `units`: the base's own where it names none. */
const scaleIn = (units: UnitSystem, unit: string | undefined): Scale => (unit === undefined ? BASE : unitScale(units, unit));

const inBase = (n: number, scale: Scale): number => convertUnitValue(n, scale, BASE);

/** `n`, which is `base` measured in `scale`, without the last digits converting leaves on it where it is the same amount without them. */
function undusted(n: number, scale: Scale, base: number): number {
  const short = Number(n.toPrecision(12));
  return (inBase(short, scale) === base ? short : n) + 0; // `+ 0` makes a negative zero plain
}

/** The number in `scale` nearest `base` that reads back at it or on the `side` of it asked for. */
function nearestWithin(base: number, scale: Scale, side: 'above' | 'below'): number {
  const n = undusted(convertUnitValue(base, BASE, scale), scale, base);
  const holds = (m: number): boolean => (side === 'below' ? inBase(m, scale) <= base : inBase(m, scale) >= base);
  if (!Number.isFinite(n) || holds(n)) return n;
  const toward = (side === 'below' ? -1 : 1) * Math.sign(scale.factor);
  let gap = Math.max(Math.abs(n) * Number.EPSILON, Number.MIN_VALUE);
  let outside = n;
  let inside = n + toward * gap;
  while (!holds(inside)) {
    outside = inside;
    gap *= 2;
    inside = n + toward * gap;
  }
  for (;;) {
    const mid = outside + (inside - outside) / 2;
    if (mid === outside || mid === inside) return inside;
    if (holds(mid)) inside = mid;
    else outside = mid;
  }
}

/** `held` measured in `unit`, for a control that offers the leaf's units: the same length, another number. */
export function prefQuantityIn(leaf: PrefQuantity, held: Quantity, unit: string): Quantity {
  const from = scaleIn(leaf.units, unitOf(held));
  const to = scaleIn(leaf.units, unit);
  const n = amount(held);
  const base = inBase(n, from);
  const value = from.factor === to.factor && from.offset === to.offset ? n : undusted(convertUnitValue(n, from, to), to, base);
  const next: Quantity = typeof held === 'number' ? { value, unit } : { ...held, value, unit };
  // An amount at a bound can round past it in another unit.
  return bounded(leaf, base) === base ? quantityHeld(leaf, next) ?? next : next;
}

/** A quantity leaf's value as a control shows it, every number in the unit it is held in. */
export interface PrefQuantityShown {
  /** Absent where the leaf holds nothing its units can read. */
  value: number | undefined;
  /** The unit shown, by the name `units` lists it under. */
  unit: string;
  /** Every unit the value may be held in. */
  units: readonly string[];
  min?: number;
  max?: number;
  /** What a person may type after the number, each unit scaled to the one shown. */
  accepts: Readonly<UnitTable>;
}

/** What `leaf` shows for `held`; where it holds nothing, the unit is its default's, or the base where that is not one of its units. */
export function prefQuantityShown(leaf: PrefQuantity, held: unknown): PrefQuantityShown {
  const read = quantityHeld(leaf, held);
  const given = unitOf(prefQuantityHeld(leaf, held)) ?? leaf.units.base;
  const scale = scaleIn(leaf.units, given);
  // A spelling the catalog knows (`foot`) shows as the name the system carries (`ft`).
  const unit = systemNameOf(leaf.units, given) ?? given;
  const least = leaf.min === undefined ? undefined : nearestWithin(leaf.min, scale, 'above');
  const most = leaf.max === undefined ? undefined : nearestWithin(leaf.max, scale, 'below');
  // A unit that counts down from the base puts the greatest amount at its least number.
  const [min, max] = scale.factor < 0 ? [most, least] : [least, most];
  return {
    value: read === undefined ? undefined : amount(read),
    unit,
    units: Object.keys(leaf.units.units),
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
    accepts: prefUnit(leaf.units, unit).accepts ?? {},
  };
}

/** `held` with its number set to `value`, measured in `unit`, within the leaf's bounds. A bare number stays bare while it is in the
 *  base unit. A `value` or `unit` the leaf cannot hold changes nothing: what comes back is {@link prefQuantityHeld}. */
export function prefQuantityWith(leaf: PrefQuantity, held: unknown, value: number, unit: string): Quantity {
  const like = prefQuantityHeld(leaf, held);
  const next: Quantity = typeof like === 'number' ? (unit === leaf.units.base ? value : { value, unit }) : { ...like, value, unit };
  return quantityHeld(leaf, next) ?? like;
}
