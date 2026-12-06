// A stored value as the control over its leaf shows it. A condition compares
// that, and not the stored form: a person writes "is on" about an Italic
// toggle, whatever string the toggle stores.

import { getOwn } from '@weasel-js/registry';
import type { PrefConditionReader } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { prefLeavesHolding, prefLeavesHoldingIn, prefSchemaHolding, UNSEEN, type PrefLeavesFound } from './holding';
import { prefObjectOf } from './object';
import type { PrefBoolean, PrefEnum, PrefLeaf, PrefObject } from './schema';

type Siblings = Record<string, unknown> | undefined;

/** The tag `value`, a union's value, holds at `tag`. */
export const prefVariantField = (value: unknown, tag: string): unknown =>
  typeof value === 'object' && value !== null ? getOwn(value as Record<string, unknown>, tag) : undefined;

/** What the control over `leaf` shows for `stored`: what its `encoding` reads it as, else `stored` itself.
 *  `siblings` is the object the leaf is a field of. */
export function prefDecodedValue(leaf: PrefLeaf, stored: unknown, siblings?: Record<string, unknown>): unknown {
  if (leaf.kind !== 'boolean' && leaf.kind !== 'enum') return stored;
  const { encoding } = leaf as PrefBoolean | PrefEnum;
  return encoding ? (encoding.read as (stored: unknown, siblings: Siblings) => unknown)(stored, siblings) : stored;
}

/**
 * `read` with each value handed back as {@link prefDecodedValue} gives it, for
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
    const found = from === 'item' ? item && prefLeavesHoldingIn(item, path) : prefLeavesHolding(holder, path);
    if (found === undefined || found === UNSEEN) return stored;
    const held = found.find((each) => (each.variants ?? []).every((v) => prefVariantField(context(v.at, from), v.tag) === v.key));
    if (held === undefined || !(held.entries ?? []).every(({ at, key }) => holdsKey(context(at, from), key))) return stored;
    if (held.within === undefined) return prefDecodedValue(held.leaf, stored);
    const leaves = from === 'item' ? item && prefLeavesHoldingIn(item, held.within) : prefLeavesHolding(holder, held.within);
    return prefDecodedValue(held.leaf, stored, siblingsOf(context(held.within, from), leaves));
  };
}

/** Whether `collection`, a list's or a map's value, holds an entry at `key`. */
const holdsKey = (collection: unknown, key: string): boolean =>
  typeof collection === 'object' && collection !== null && Object.hasOwn(collection, key);

/** The object `held`, the value of the leaf among `leaves` a field sits in, reads as: a scalar lifted as the field's
 *  own read lifts it, so the field and its siblings come from one object. */
function siblingsOf(held: unknown, leaves: PrefLeavesFound): Siblings {
  if (typeof held === 'object' && held !== null) return held as Siblings;
  const object = Array.isArray(leaves) ? leaves.find(({ leaf }) => leaf.kind === 'object') : undefined;
  return object === undefined || held === undefined ? undefined : prefObjectOf(object.leaf as PrefObject, held);
}
