// A stored value as the control over its leaf shows it. A condition compares
// that, and not the stored form: a person writes "is on" about an Italic
// toggle, whatever string the toggle stores.

import type { PrefConditionReader } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { prefLeavesHolding, prefLeavesHoldingIn, prefSchemaHolding, type PrefHeld } from './holding';
import { isPlainObject } from '@weasel-js/registry';
import { prefIsClearable, prefValueAbsent } from './leafValue';
import { prefKindOf } from './kinds';
import { prefObjectField, prefObjectOf } from './object';
import { prefStringHeld } from './repair';
import type { PrefBoolean, PrefEnum, PrefLeaf, PrefNumber, PrefObject, PrefString } from './schema';

type Siblings = Record<string, unknown> | undefined;

/** The tag `value`, a union's value, holds at `tag`. */
export const prefVariantField = (value: unknown, tag: string): unknown =>
  typeof value === 'object' && value !== null ? prefObjectField(value as Record<string, unknown>, tag) : undefined;

/** What the control over `leaf` shows for `stored`: what its `encoding` reads it as, else `stored` itself.
 *  `siblings` is the object the leaf is a field of. */
export function prefDecodedValue(leaf: PrefLeaf, stored: unknown, siblings?: Record<string, unknown>): unknown {
  if (leaf.kind !== 'boolean' && leaf.kind !== 'enum' && leaf.kind !== 'number') return stored;
  const { encoding } = leaf as PrefBoolean | PrefEnum | PrefNumber;
  return encoding ? (encoding.read as (stored: unknown, siblings: Siblings) => unknown)(stored, siblings) : stored;
}

/** What a condition compares for `stored`: the `scalar` of a registered kind that has one, else what the control shows. */
function comparedValue(leaf: PrefLeaf, stored: unknown, siblings?: Record<string, unknown>): unknown {
  if (prefIsClearable(leaf) && prefValueAbsent(leaf, stored)) return undefined;
  if (leaf.kind === 'string' && typeof stored === 'string') return prefStringHeld(leaf as PrefString, stored);
  if (stored !== undefined && stored !== null) {
    const scalar = prefKindOf(leaf.kind)?.scalar;
    if (scalar) return scalar(stored, leaf);
  }
  return prefDecodedValue(leaf, stored, siblings);
}

/**
 * `read` with each value handed back as {@link prefDecodedValue} gives it, or as the `scalar` of its registered kind, for
 * the leaf of `schema` at that path, a field of an `object` or a `union` leaf
 * included. A field's siblings are what `read` finds at its leaf's path. A
 * path read from the entry is held to `item`, the leaf describing that entry.
 * A path no leaf of `schema` holds is held to `over`, the schema it is drawn
 * over.
 */
export function prefShownReader(
  schema: PrefGroup | PrefSection, read: PrefConditionReader, item?: PrefLeaf, over?: PrefGroup | PrefSection,
): PrefConditionReader {
  return shownReaderOver(schema, read, item, over);
}

/**
 * {@link prefShownReader}, where `readOver` reads a path as `over` alone holds it. A field `over` holds takes its
 * variant tags and siblings from there, so it is decoded against the value it came from, not one `schema` declares at
 * the same path.
 */
export function shownReaderOver(
  schema: PrefGroup | PrefSection, read: PrefConditionReader, item?: PrefLeaf, over?: PrefGroup | PrefSection,
  readOver?: (path: string) => unknown,
): PrefConditionReader {
  return (path, from) => {
    const stored = read(path, from);
    const holder = prefSchemaHolding(schema, path, over);
    const context: PrefConditionReader = from !== 'item' && holder === over && readOver ? (at) => readOver(at) : read;
    /** What describes the value at `at` as things are held: its variants and its entries all there. */
    const activeAt = (at: string): PrefHeld | undefined => {
      const holding = {
        hasEntry: (collection: string, key: string) => holdsKey(context(collection, from), key),
        readsObject: (path: string, leaf: PrefObject) => {
          const value = context(path, from);
          return prefValueAbsent(leaf, value) || prefObjectOf(leaf, value) !== undefined;
        },
      };
      const found = from === 'item' ? item && prefLeavesHoldingIn(item, at, holding) : prefLeavesHolding(holder, at, holding);
      if (!Array.isArray(found)) return undefined;
      return found.find(({ variants = [] }) => variants.every((v) => prefVariantField(context(v.at, from), v.tag) === v.key));
    };
    const held = activeAt(path);
    if (held === undefined) return stored;
    if (held.within === undefined) return comparedValue(held.leaf, stored);
    return comparedValue(held.leaf, stored, siblingsOf(context(held.within, from), activeAt(held.within)?.leaf));
  };
}

/** Whether `collection`, a list's or a map's value, holds an entry at `key`. */
const holdsKey = (collection: unknown, key: string): boolean =>
  typeof collection === 'object' && collection !== null && Object.hasOwn(collection, key);

/** The object `held`, the value of the `object` or `union` leaf a field sits in, reads as: lifted as the field's own
 *  read lifts it, so the field and its siblings come from one object. */
function siblingsOf(held: unknown, within: PrefLeaf | undefined): Siblings {
  if (within?.kind === 'object') return prefObjectOf(within as PrefObject, held);
  return isPlainObject(held) ? held : undefined;
}
