// How the alternatives of a split value fold into one, by kind.

import { mixRgbaWeighted, parseColor, rgbaToHex } from '@weasel-js/paint';
import { prefLeafLacks, prefQuantityIn, type PrefQuantity, type PrefWeighted, type PrefLeaf } from '@weasel-js/prefs-schema';
import { prefStoredDefault } from '@weasel-js/prefs-schema/internal';
import { amount, unitOf, type Quantity } from '@weasel-js/quantity';
import { getOwn, isFiniteNumber } from '@weasel-js/registry';

/**
 * Folds a split value's alternatives into the one value read. `members` holds
 * two or more, each weighing more than nothing and the heaviest 1, and their
 * weights need not sum to 1.
 */
export type PrefBlend = (members: readonly PrefWeighted[], leaf: PrefLeaf) => unknown;

/** The first of the members that weigh the most. */
const heaviest: PrefBlend = (members) => members.reduce((most, m) => (m.weight > most.weight ? m : most)).value;

const blendNumber: PrefBlend = (members, leaf) => {
  let most = 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const { value, weight } of members) {
    if (!isFiniteNumber(value)) return heaviest(members, leaf);
    most = Math.max(most, weight);
    lo = Math.min(lo, value);
    hi = Math.max(hi, value);
  }
  // Scaled to the heaviest so no product or total overflows, and held to the
  // members' range, which rounding would otherwise leave by an ulp.
  let total = 0;
  for (const { weight } of members) total += weight / most;
  let sum = 0;
  for (const { value, weight } of members) sum += (value as number) * (weight / most / total);
  return Math.min(hi, Math.max(lo, sum));
};

const blendColor: PrefBlend = (members, leaf) => {
  try {
    return rgbaToHex(mixRgbaWeighted(members.map(({ value, weight }) => ({ color: parseColor(value as string), weight }))));
  } catch {
    return heaviest(members, leaf);
  }
};

/** Mixed as lengths are, whatever unit each is in, and left in the heaviest one's. */
const blendQuantity: PrefBlend = (members, leaf) => {
  const quantity = leaf as PrefQuantity;
  const like = heaviest(members, leaf) as Quantity;
  if (prefLeafLacks(leaf) !== undefined) return like;
  const { base } = quantity.units;
  try {
    const mixed = blendNumber(members.map(({ value, weight }) => ({ value: amount(prefQuantityIn(quantity, value as Quantity, base)), weight })), leaf) as number;
    if (typeof like === 'number') return mixed;
    return prefQuantityIn(quantity, { ...like, value: mixed, unit: base }, unitOf(like) ?? base);
  } catch {
    return like;
  }
};

/** The blends of the built-in kinds that have one. Every other kind takes its heaviest member. */
export const PREF_BLENDS: Readonly<Record<string, PrefBlend>> = { number: blendNumber, color: blendColor, quantity: blendQuantity };

/**
 * `members` as a blend takes them, a negative or NaN weight counted as none: where any weighs infinitely, those
 * alone at equal weight, the limit of an ever-heavier weight; where none weighs anything (a product of nested
 * weights underflowed), all at equal weight; otherwise each weight scaled to the heaviest, so no blend's total
 * overflows.
 */
function foldWeights(given: readonly PrefWeighted[]): readonly PrefWeighted[] {
  const members = given.map((m) => (m.weight > 0 ? m : { value: m.value, weight: 0 }));
  if (members.some((m) => m.weight === Infinity)) return members.filter((m) => m.weight === Infinity).map((m) => ({ value: m.value, weight: 1 }));
  if (members.every((m) => m.weight === 0)) return members.map((m) => ({ value: m.value, weight: 1 }));
  const most = members.reduce((heaviest, m) => Math.max(heaviest, m.weight), 0);
  return members.map((m) => ({ value: m.value, weight: m.weight / most })).filter((m) => m.weight > 0);
}

/**
 * The value `members` fold into for `leaf`: what it stores at its default where there are
 * no members, the member itself where one holds all the weight, and otherwise
 * what the kind's blend makes of them, members that all weigh nothing counted
 * at equal weight. `blends` is keyed by `kind`, and one
 * given for a built-in kind replaces that kind's own.
 */
export function blendPref(leaf: PrefLeaf, members: readonly PrefWeighted[], blends?: Readonly<Record<string, PrefBlend>>): unknown {
  if (members.length === 0) return prefStoredDefault(leaf);
  if (members.length === 1) return members[0]!.value;
  const folded = foldWeights(members);
  if (folded.length === 1) return folded[0]!.value;
  const blend = getOwn(blends, leaf.kind)
    ?? getOwn(PREF_BLENDS, leaf.kind)
    ?? heaviest;
  return blend(folded, leaf);
}
