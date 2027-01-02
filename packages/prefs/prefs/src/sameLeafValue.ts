import { paintsEqual, type Paint } from '@weasel-js/paint';
import { isPrefScope, PREF_ELSE, prefLeafLacks, prefVariantOf, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefQuantity, type PrefUnion } from '@weasel-js/prefs-schema';
import { sectionLeavesUnchecked } from '@weasel-js/prefs-schema/internal';
import { createPart, deepEqual, getOwn, isPlainObject } from '@weasel-js/registry';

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
  if (prefLeafLacks(leaf) !== undefined) return false;
  switch (leaf.kind) {
    case 'color':
      return typeof a === 'string' && typeof b === 'string' && paintsEqual({ color: a }, { color: b });
    case 'paint':
      return isPlainObject(a) && isPlainObject(b) && paintsEqual(a as unknown as Paint, b as unknown as Paint);
    case 'quantity':
      return deepEqual(longForm(leaf as PrefQuantity, a), longForm(leaf as PrefQuantity, b), { undefinedAsAbsent: true });
    case 'object':
      return isPlainObject(a) && isPlainObject(b) && sameFields(leaf as PrefObject, a, b);
    case 'map':
      return isPlainObject(a) && isPlainObject(b) && sameEntries(a, b, (_, x, y) => sameLeafValue((leaf as PrefMap).item, x, y));
    case 'union': {
      const variant = prefVariantOf(leaf as PrefUnion, a);
      return !!variant && isPlainObject(a) && isPlainObject(b) && variant[0] === prefVariantOf(leaf as PrefUnion, b)?.[0]
        && sameFields(variant[1], a, b);
    }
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
    && options.every((option) => Object.hasOwn(b.$in, option) && sameHeld(leaf, getOwn(a.$in, option), getOwn(b.$in, option))) && sameHeld(leaf, a[PREF_ELSE], b[PREF_ELSE]);
}

interface Fields {
  leaf?: PrefLeaf;
  children: Map<string, Fields>;
}

const fieldsOf = createPart((leaf: PrefObject): Fields => {
  const root: Fields = { children: new Map() };
  for (const [path, child] of sectionLeavesUnchecked(leaf.children)) {
    let fields = root;
    for (const key of path.split('.')) {
      let nested = fields.children.get(key);
      if (!nested) fields.children.set(key, (nested = { children: new Map() }));
      fields = nested;
    }
    fields.leaf = child;
  }
  return root;
});

function sameEntries(
  a: Record<string, unknown>, b: Record<string, unknown>,
  same: (key: string, x: unknown, y: unknown) => boolean,
): boolean {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => same(key, getOwn(a, key), getOwn(b, key)));
}

function sameFields(leaf: PrefObject, a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return leaf.children !== undefined && sameField(fieldsOf(leaf), a, b);
}

function sameField(fields: Fields | undefined, a: unknown, b: unknown): boolean {
  if (fields?.leaf) return sameLeafValue(fields.leaf, a, b);
  if (fields?.children.size && isPlainObject(a) && isPlainObject(b)) {
    return sameEntries(a, b, (key, x, y) => sameField(fields.children.get(key), x, y));
  }
  return deepEqual(a, b, { undefinedAsAbsent: true });
}
