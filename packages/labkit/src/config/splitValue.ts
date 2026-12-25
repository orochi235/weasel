import {
  isBuiltinPref,
  isPrefScope,
  PREF_ELSE,
  type PrefLeaf,
  type PrefScope,
  prefScopesOf,
} from '@weasel-js/prefs';
import { setOwn } from '@weasel-js/registry';

const OBJECT_KINDS: ReadonlySet<string> = new Set(['object', 'map', 'union']);

/**
 * Whether `held` is a split value (`{ $by, $in }`) where `leaf` holds it, read as prefs' store reads one: any split
 * for a leaf whose values are not objects, and for one whose values are (an object, a map, a union or a lab's own
 * kind, any of which may own `$by` and `$in` as fields) only where it declares `scopes`. With no leaf there is
 * nothing to ask, so a value of that shape is a split.
 */
export function heldAsSplit(leaf: PrefLeaf | undefined, held: unknown): held is PrefScope {
  if (!isPrefScope(held)) return false;
  if (leaf === undefined) return true;
  const holdsObjects = OBJECT_KINDS.has(leaf.kind) || !isBuiltinPref(leaf);
  return !holdsObjects || prefScopesOf(leaf).length > 0;
}

/** `split` with `fn` applied to each value it holds, through nested splits and the shared value; the same object
 *  where `fn` changes nothing. */
export function mapSplitValues(split: PrefScope, fn: (value: unknown) => unknown): PrefScope {
  const walk = (value: unknown): unknown =>
    isPrefScope(value) ? mapSplitValues(value, fn) : fn(value);
  let held: Record<string, unknown> | undefined;
  for (const [option, value] of Object.entries(split.$in)) {
    const next = walk(value);
    if (next === value) continue;
    held ??= { ...split.$in };
    setOwn(held, option, next);
  }
  let out: PrefScope = held ? { ...split, $in: held } : split;
  if (Object.hasOwn(split, PREF_ELSE)) {
    const rest = split[PREF_ELSE];
    const next = walk(rest);
    if (next !== rest) out = { ...out, [PREF_ELSE]: next };
  }
  return out;
}
