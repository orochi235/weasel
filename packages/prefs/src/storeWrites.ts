// What a store writes: a value encoded for storage, into the value the
// selectors name where the pref is scoped.

import { setOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { prefSectionLeaves, type PrefList, isPrefScope, PREF_ELSE, type PrefScope, type PrefSelection, type PrefMap, type PrefLeaf, type PrefObject, prefScopedDefault, prefVariantOf, type PrefUnion, prefObjectField, prefObjectWithField } from '@weasel-js/prefs-schema';
import { dropUnlisted, mapScopeValues, repairScope, writeDeclared, prefOverridesLookup, declaredSelectorsOf, type PrefOverridesLookup } from '@weasel-js/prefs-schema/internal';
import { knownSelectorsOf, optionsOf, selectionAt } from './snapshot';
import { emptyRecord, isAutoRecord, isClearable, recordValue, stampRecord } from './stamp';

/** JSON storage cannot keep an infinity; `repairPrefValue` reads these back. */
const encodeInfinity = (leaf: PrefLeaf, value: unknown): unknown => {
  if (leaf.kind === 'number') return value === Infinity || value === -Infinity ? String(value) : value;
  // A list or map that declares no item (an app's validator reads it) holds entries nothing here describes.
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind === 'list' && Array.isArray(value)) return item ? value.map((entry) => encodeInfinity(item, entry)) : value;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const held = value as Record<string, unknown>;
  if (leaf.kind === 'map') {
    if (!item) return value;
    return Object.fromEntries(Object.entries(held).map(([key, entry]) => [key, encodeInfinity(item, entry)]));
  }
  const fields = leaf.kind === 'union' ? prefVariantOf(leaf as PrefUnion, held)?.[1] : leaf;
  if (fields?.kind !== 'object') return value;
  let out: Record<string, unknown> = held;
  for (const [key, field] of prefSectionLeaves((fields as PrefObject).children)) {
    const at = prefObjectField(held, key);
    if (at === undefined) continue;
    const encoded = encodeInfinity(field, at);
    if (encoded !== at) out = prefObjectWithField(fields as PrefObject, out, key, encoded);
  }
  return out;
};

/** `held` with every member that holds `undefined` left out: an option written clear reads as one never written.
 *  `undefined` where nothing is left. */
const dropCleared = (held: unknown, overrides?: PrefOverridesLookup): unknown => {
  if (!isPrefScope(held)) return held;
  const $in: Record<string, unknown> = {};
  for (const [option, member] of Object.entries(held.$in)) {
    const kept = dropCleared(member, overrides);
    if (kept !== undefined) setOwn($in, option, kept);
  }
  const rest = Object.hasOwn(held, PREF_ELSE) ? dropCleared(held[PREF_ELSE], overrides) : undefined;
  if (Object.keys($in).length === 0 && rest === undefined && overrides?.(held.$by) === undefined) return undefined;
  const out: PrefScope = { $by: held.$by, $in };
  return rest === undefined ? out : { ...out, [PREF_ELSE]: rest };
};

/** What the writes of a store are made over. */
export interface PrefWritesSource {
  leaves: ReadonlyMap<string, PrefLeaf>;
  cache: OwnedRecordCache;
  /** The options of each leaf a value may be split by. */
  selectors: ReadonlyMap<string, readonly string[]>;
  /** The options of every leaf a stored scope may be split by and still read; `selectors` where absent. */
  readSelectors?: ReadonlyMap<string, readonly string[]>;
  /** The admitted selectors: paths the schema admits as no pref, whose options the app names. */
  admitted: ReadonlySet<string>;
  /** The schema version a value written is in, stamped on its record. */
  version: number;
  /** The option each selector is set to, read as a write is made. */
  selection: () => PrefSelection;
  /** What the leaf at a path holds while it is auto, repaired; nothing while it is pinned. */
  autoHeld: (path: string) => { held: unknown } | undefined;
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `set`. */
export function prefWrites({ leaves, cache, selectors, readSelectors, admitted, version, selection, autoHeld, warnIfClosed }: PrefWritesSource): {
  set: (path: string, value: unknown, write?: { at?: PrefSelection }) => void;
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
} {
  /** The leaf's split default as stored, where it has one it can hold. */
  const unsetScope = (leaf: PrefLeaf): unknown => {
    const scope = prefScopedDefault(leaf);
    const axes = declaredSelectorsOf(leaf);
    if (scope === undefined || !axes?.length) return undefined;
    return repairScope(scope, axes, (by) => optionsOf({ selectors, admitted }, by), (member) => encodeInfinity(leaf, member), prefOverridesLookup(leaf));
  };
  /** `stored` where the store can read it, else what it reads instead: a scope split by a selector the schema lacks
   *  reads as nothing stored, and a write kept on top of it would read so too. */
  const readable = (leaf: PrefLeaf, stored: unknown): unknown => {
    if (!isPrefScope(stored)) return stored;
    const read = repairScope(stored, knownSelectorsOf({ selectors, readSelectors, admitted }), (by) => optionsOf({ selectors, readSelectors, admitted }, by), (member) => member, prefOverridesLookup(leaf));
    return read === undefined ? unsetScope(leaf) : stored;
  };
  const store = (path: string, stored: unknown): void => {
    // Unset is stored as nothing, which a stamp would turn into something.
    cache.set(path, stored === undefined ? undefined : stampRecord(stored, version));
  };
  const set = (path: string, value: unknown, write?: { at?: PrefSelection }): void => {
    warnIfClosed(path);
    const leaf = leaves.get(path);
    if (!leaf) {
      console.warn(`[prefs] no leaf at "${path}"; ignoring the write`);
      return;
    }
    const split = !!declaredSelectorsOf(leaf)?.length;
    if (isPrefScope(value)) {
      const overrides = prefOverridesLookup(leaf);
      store(path, dropCleared(dropUnlisted(mapScopeValues(value, (member) => encodeInfinity(leaf, member)), overrides), overrides));
      return;
    }
    const stored = encodeInfinity(leaf, value);
    if (!split) {
      // Clearing a clearable leaf pins it empty; holding nothing would read as its default or Auto.
      if (stored === undefined && isClearable(leaf)) cache.set(path, emptyRecord(version));
      else store(path, stored);
      return;
    }
    const auto = autoHeld(path);
    const had = auto?.held !== undefined
      ? mapScopeValues(auto.held, (member) => encodeInfinity(leaf, member))
      : cache.has(path) && !isAutoRecord(cache.get(path)) ? readable(leaf, recordValue(cache.get(path))) : unsetScope(leaf);
    const now = selection();
    const under = write?.at ? selectionAt(selectors, now, write.at, admitted) : now;
    const overridesOf = prefOverridesLookup(leaf);
    const absent = encodeInfinity(leaf, leaf.default);
    const next = writeDeclared(dropUnlisted(had, overridesOf), declaredSelectorsOf(leaf)!, under, now, stored, absent, overridesOf, had !== undefined);
    store(path, stored === undefined ? dropCleared(next, overridesOf) : next);
  };
  return {
    set,
    pin: (path, leaf, held) => {
      if (held === undefined && isClearable(leaf)) cache.set(path, emptyRecord(version));
      else store(path, mapScopeValues(held, (value) => encodeInfinity(leaf, value)));
    },
  };
}
