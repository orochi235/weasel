// The quantity leaf: a number kept in the unit it was given in.

import type { PrefValueBase } from '@weasel-js/prefs-kernel';
import { amount, entryScale, resolveUnit, retag, unitOf, unitScale, type Display, type Quantity, type UnitSystem } from '@weasel-js/quantity';
import { isPlainObject } from '@weasel-js/registry';

/**
 * A pref whose value is a number with its unit, `{ value: 12, unit: 'mm' }`, kept in the unit it was entered in. A bare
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
  return retag(like, (base - offset) / factor);
}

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
    : Number((((amount(held) * from.factor + from.offset) - to.offset) / to.factor).toPrecision(12));
  return typeof held === 'number' ? { value, unit } : { ...held, value, unit };
}
