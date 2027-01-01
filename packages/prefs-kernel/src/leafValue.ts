import { prefKindOf } from './kinds';
import type { PrefLeaf } from './schema';

/** Whether `held` is no value at all for `leaf`: `undefined`, or `null` except for an encoded leaf or a kind that is `nullable`. */
export function prefValueAbsent(leaf: PrefLeaf, held: unknown): boolean {
  return held === undefined || (held === null && !prefIsEncoded(leaf) && prefKindOf(leaf.kind)?.nullable !== true);
}

/**
 * What a params surface shows for the value held at `leaf`: that value, else
 * the leaf's default. A clearable leaf holding nothing is cleared, and shows
 * nothing. `unset` is for a surface where holding nothing means the owner has
 * no such property, a scene node's: it shows nothing there too.
 */
export function prefValueOrDefault(leaf: PrefLeaf, held: unknown, { unset = false }: { unset?: boolean } = {}): unknown {
  if (!prefValueAbsent(leaf, held)) return held;
  if (unset || prefIsClearable(leaf)) return undefined;
  return (leaf as { default?: unknown }).default;
}

/** What `leaf` stores at its default. Nothing for one with an `encoding`, whose `default` is the option its control shows
 *  and whose encoding reads holding nothing as that; else its `default`. */
export function prefStoredDefault(leaf: PrefLeaf): unknown {
  return prefIsEncoded(leaf) ? undefined : (leaf as { default?: unknown }).default;
}

/** Whether `leaf` stores something other than what its control shows, read back through its `encoding`. */
export function prefIsEncoded(leaf: PrefLeaf): boolean {
  return (leaf.kind === 'boolean' || leaf.kind === 'enum' || leaf.kind === 'number') && (leaf as { encoding?: unknown }).encoding !== undefined;
}

/** Whether `leaf` holding nothing is cleared, and shows nothing rather than its default. */
export function prefIsClearable(leaf: PrefLeaf): boolean {
  return (leaf as { clearable?: boolean }).clearable === true;
}
