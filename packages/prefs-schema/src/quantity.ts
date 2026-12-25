// The quantity leaf: a number kept in the unit it was given in.

import type { PrefValueBase } from '@weasel-js/prefs-kernel';
import { amount, entryScale, resolveUnit, retag, unitOf, unitScale, type Display, type Quantity, type UnitSystem, type UnitTable } from '@weasel-js/quantity';
import { isPlainObject } from '@weasel-js/registry';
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

/** What `held`, a value of `leaf`, is in the base unit; `undefined` for one that is no quantity of its units. */
export function quantityInBase(leaf: PrefQuantity, held: unknown): number | undefined {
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

/** `held` as `leaf` reads it: held to its bounds, in its own unit; `undefined` for one that is no quantity of its units. */
export function quantityHeld(leaf: PrefQuantity, held: unknown): Quantity | undefined {
  const base = quantityInBase(leaf, held);
  if (base === undefined) return undefined;
  const within = Math.max(leaf.min ?? -Infinity, Math.min(leaf.max ?? Infinity, base));
  return within === base ? (held as Quantity) : quantityFromBase(leaf, held as Quantity, within);
}

/** `base` as a quantity in the unit `like` is in, carrying what else `like` carries. */
function quantityFromBase(leaf: PrefQuantity, like: Quantity, base: number): Quantity {
  const { factor, offset } = scaleIn(leaf.units, unitOf(like));
  return retag(like, undusted((base - offset) / factor));
}

/** `n` without the last digits converting between units leaves on it. */
const undusted = (n: number): number => Number(n.toPrecision(12));

/** The scale of `unit` in `units`: the base's own where it names none. */
function scaleIn(units: UnitSystem, unit: string | undefined): { factor: number; offset: number } {
  return unit === undefined ? entryScale(1) : unitScale(units, unit);
}

/** `held` measured in `unit`, for a control that offers the leaf's units: the same length, another number. */
export function prefQuantityIn(leaf: PrefQuantity, held: Quantity, unit: string): Quantity {
  const from = scaleIn(leaf.units, unitOf(held));
  const to = scaleIn(leaf.units, unit);
  const value = from.factor === to.factor && from.offset === to.offset
    ? amount(held)
    : undusted(((amount(held) * from.factor + from.offset) - to.offset) / to.factor);
  return typeof held === 'number' ? { value, unit } : { ...held, value, unit };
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

/** What `leaf` shows for `held`; the unit is its default's where it holds nothing. */
export function prefQuantityShown(leaf: PrefQuantity, held: unknown): PrefQuantityShown {
  const read = quantityHeld(leaf, held);
  const given = unitOf(read ?? leaf.default ?? 0) ?? leaf.units.base;
  const { factor, offset } = scaleIn(leaf.units, given);
  const units = Object.keys(leaf.units.units);
  // A spelling the catalog knows (`foot`) shows as the name the system carries (`ft`).
  const unit = units.includes(given) ? given : units.find((name) => {
    const other = scaleIn(leaf.units, name);
    return other.factor === factor && other.offset === offset;
  }) ?? given;
  const shown = (base: number) => undusted((base - offset) / factor);
  return {
    value: read === undefined ? undefined : amount(read),
    unit,
    units,
    ...(leaf.min === undefined ? {} : { min: shown(leaf.min) }),
    ...(leaf.max === undefined ? {} : { max: shown(leaf.max) }),
    accepts: prefUnit(leaf.units, unit).accepts ?? {},
  };
}

/** `held` with its number set to `value`, measured in `unit`, within the leaf's bounds. A bare number stays bare while it is in the base unit. */
export function prefQuantityWith(leaf: PrefQuantity, held: unknown, value: number, unit: string): Quantity {
  const like = quantityHeld(leaf, held) ?? leaf.default ?? 0;
  const next: Quantity = typeof like === 'number' ? (unit === leaf.units.base ? value : { value, unit }) : { ...like, value, unit };
  return quantityHeld(leaf, next) ?? next;
}
