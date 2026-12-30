import { paintsEqual, type Paint } from '@weasel-js/paint';
import { isPrefScope, PREF_ELSE, type PrefLeaf, type PrefList, type PrefObject, type PrefQuantity } from '@weasel-js/prefs-schema';
import { sectionLeavesUnchecked } from '@weasel-js/prefs-schema/internal';
import { deepEqual, getOwn, isPlainObject } from '@weasel-js/registry';

/** A quantity in its long form: a bare number is one of the base unit. */
const longForm = (leaf: PrefQuantity, held: unknown): unknown =>
  typeof held === 'number' ? { value: held, unit: leaf.units.base } : held;

/**
 * Whether two values of `leaf` are one setting. A control may write a value back in another form than the schema's
 * author gave the default in: a color `#fff` as `#ffffff`, a paint with its opacity filled in, a quantity with its
 * unit, an object with an emptied field held as `undefined`.
 */
export function sameLeafValue(leaf: PrefLeaf, a: unknown, b: unknown): boolean {
  if (deepEqual(a, b, { undefinedAsAbsent: true })) return true;
  switch (leaf.kind) {
    case 'color':
      return typeof a === 'string' && typeof b === 'string' && paintsEqual({ color: a }, { color: b });
    case 'paint':
      return isPlainObject(a) && isPlainObject(b) && paintsEqual(a as unknown as Paint, b as unknown as Paint);
    case 'quantity':
      return deepEqual(longForm(leaf as PrefQuantity, a), longForm(leaf as PrefQuantity, b), { undefinedAsAbsent: true });
    case 'object':
      return isPlainObject(a) && isPlainObject(b) && sameFields(leaf as PrefObject, a, b);
    case 'list': {
      const { item } = leaf as PrefList;
      return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((entry, i) => sameLeafValue(item, entry, b[i]));
    }
    default:
      return false;
  }
}

/** {@link sameLeafValue} for what a pref holds: two split values are the same split alike, with the same setting at each option. */
export function sameHeld(leaf: PrefLeaf, a: unknown, b: unknown): boolean {
  if (!isPrefScope(a) || !isPrefScope(b)) return !isPrefScope(a) && !isPrefScope(b) && sameLeafValue(leaf, a, b);
  const options = Object.keys(a.$in);
  return a.$by === b.$by && options.length === Object.keys(b.$in).length && Object.hasOwn(a, PREF_ELSE) === Object.hasOwn(b, PREF_ELSE)
    && options.every((option) => Object.hasOwn(b.$in, option) && sameHeld(leaf, a.$in[option], b.$in[option])) && sameHeld(leaf, a[PREF_ELSE], b[PREF_ELSE]);
}

/** Whether every field two objects hold is the same setting, one `leaf` declares no child for compared as it is. */
function sameFields(leaf: PrefObject, a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const children = new Map(sectionLeavesUnchecked(leaf.children));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => {
    const child = children.get(key);
    const [x, y] = [getOwn(a, key), getOwn(b, key)];
    return child ? sameLeafValue(child, x, y) : deepEqual(x, y, { undefinedAsAbsent: true });
  });
}
