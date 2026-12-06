// A stored value as the control over its leaf shows it. A condition compares
// that, and not the stored form: a person writes "is on" about an Italic
// toggle, whatever string the toggle stores.

import { getOwn } from '@weasel-js/registry';
import type { PrefConditionReader } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { prefLeavesHolding, prefLeavesHoldingIn, prefSchemaHolding, UNSEEN } from './holding';
import type { PrefBoolean, PrefEnum, PrefLeaf } from './schema';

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
    if (held === undefined) return stored;
    const object = held.within === undefined ? undefined : context(held.within, from);
    return prefDecodedValue(held.leaf, stored, typeof object === 'object' && object !== null ? (object as Siblings) : undefined);
  };
}
