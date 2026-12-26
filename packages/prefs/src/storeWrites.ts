// What a store writes: a value encoded for storage, into the value the
// selectors name where the pref is scoped.

import { setOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { prefChildrenOf, prefSectionLeaves, type PrefList, isPrefScope, PREF_ELSE, type PrefChainOf, type PrefScope, type PrefSelection, type PrefMap, type PrefLeaf, type PrefObject, prefScopedDefault, prefVariantOf, type PrefUnion, prefObjectField, prefObjectWithField } from '@weasel-js/prefs-schema';
import { dropUnlisted, mapScopeValues, PREF_NO_MEMBER, repairScope, writeDeclared, prefOverridesLookup, declaredSelectorsOf } from '@weasel-js/prefs-schema/internal';
import { resetScope } from './scopeReset';
import { holdersOf, knownSelectorsOf, scopeReachOf } from './snapshot';
import { prefStartsAuto } from './autoReset';
import { canPinEmpty, leafRecordOf } from './leafRecord';
import { emptyRecord, stampRecord } from './stamp';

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
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(fields as PrefObject))) {
    const at = prefObjectField(held, key);
    if (at === undefined) continue;
    const encoded = encodeInfinity(field, at);
    if (encoded !== at) out = prefObjectWithField(fields as PrefObject, out, key, encoded);
  }
  return out;
};

/** `held` with every member that holds `undefined` left out: an option written clear reads as one never written.
 *  `undefined` where nothing is left. */
const dropCleared = (held: unknown, overrides?: ReturnType<typeof prefOverridesLookup>): unknown => {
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
  /** The groups of each leaf a value may be split by, which a scope may hold a value for. */
  groups?: ReadonlyMap<string, readonly string[]>;
  /** The options each option of a selector follows; absent where none follows another. */
  chainOf?: PrefChainOf;
  /** The schema version a value written is in, stamped on its record. */
  version: number;
  /** The option each selector is set to, read as a write is made. */
  selection: (at?: PrefSelection) => PrefSelection;
  /** What the leaf at a path holds while it is auto, repaired; nothing while it is pinned. */
  autoHeld: (path: string) => { held: unknown } | undefined;
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `set`. */
export function prefWrites({ leaves, cache, selectors, readSelectors, admitted, groups, chainOf, version, selection, autoHeld, warnIfClosed }: PrefWritesSource): {
  set: (path: string, value: unknown, write?: { at?: PrefSelection; cascade?: boolean }) => void;
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
  /** Store `stored`, already as a record holds it. */
  store: (path: string, stored: unknown) => void;
  /** The leaf's split default as a record holds it, where it has one it can hold. */
  unsetScope: (leaf: PrefLeaf) => unknown;
} {
  /** The leaf's split default as stored, where it has one it can hold. */
  const unsetScope = (leaf: PrefLeaf): unknown => {
    const scope = prefScopedDefault(leaf);
    const axes = declaredSelectorsOf(leaf);
    if (scope === undefined || !axes?.length) return undefined;
    return repairScope(scope, axes, (by) => holdersOf({ selectors, admitted, groups }, by), (member) => encodeInfinity(leaf, member), prefOverridesLookup(leaf));
  };
  /** `stored` where the store can read it, else what it reads instead: a scope split by a selector the schema lacks
   *  reads as nothing stored, and a write kept on top of it would read so too. */
  const readable = (leaf: PrefLeaf, stored: unknown): unknown => {
    if (!isPrefScope(stored)) return stored;
    const read = repairScope(stored, knownSelectorsOf({ selectors, readSelectors, admitted }), (by) => holdersOf({ selectors, readSelectors, admitted, groups }, by), (member) => member, prefOverridesLookup(leaf));
    return read === undefined ? unsetScope(leaf) : stored;
  };
  const store = (path: string, stored: unknown): void => {
    // Unset is stored as nothing, which a stamp would turn into something.
    cache.set(path, stored === undefined ? undefined : stampRecord(stored, version));
  };
  const unsetReadsEmpty = (leaf: PrefLeaf): boolean =>
    !prefStartsAuto(leaf) && leaf.default === undefined && dropCleared(unsetScope(leaf), prefOverridesLookup(leaf)) === undefined;
  /** Store `held` with its cleared members left out, pinning the leaf empty where none is left and holding nothing
   *  would read as something else. */
  const storeCleared = (path: string, leaf: PrefLeaf, held: unknown): void => {
    const kept = dropCleared(held, prefOverridesLookup(leaf));
    if (kept === undefined && canPinEmpty(leaf) && !unsetReadsEmpty(leaf)) cache.set(path, emptyRecord(version));
    else store(path, kept);
  };
  /** What a write to one option of a split leaf is made on top of, as stored; `undefined` for nothing held. */
  const baseOf = (path: string, leaf: PrefLeaf): unknown => {
    const auto = autoHeld(path);
    if (auto) {
      if (auto.held !== undefined) return mapScopeValues(auto.held, (member) => encodeInfinity(leaf, member));
      return canPinEmpty(leaf) ? undefined : unsetScope(leaf);
    }
    const record = leafRecordOf(cache, path, leaf);
    if (record.is === 'value') return readable(leaf, record.value);
    return record.is === 'empty' ? undefined : unsetScope(leaf);
  };
  const set = (path: string, value: unknown, write?: { at?: PrefSelection; cascade?: boolean }): void => {
    warnIfClosed(path);
    const leaf = leaves.get(path);
    if (!leaf) {
      console.warn(`[prefs] no leaf at "${path}"; ignoring the write`);
      return;
    }
    const split = !!declaredSelectorsOf(leaf)?.length;
    if (isPrefScope(value)) {
      storeCleared(path, leaf, dropUnlisted(mapScopeValues(value, (member) => encodeInfinity(leaf, member)), prefOverridesLookup(leaf)));
      return;
    }
    const stored = encodeInfinity(leaf, value);
    if (!split) {
      // Holding nothing would read as the leaf's default or Auto.
      if (stored === undefined && canPinEmpty(leaf)) cache.set(path, emptyRecord(version));
      else store(path, stored);
      return;
    }
    const had = baseOf(path, leaf);
    const now = selection();
    const under = write?.at ? selection(write.at) : now;
    const overridesOf = prefOverridesLookup(leaf);
    const absent = encodeInfinity(leaf, leaf.default);
    let next = writeDeclared(dropUnlisted(had, overridesOf), declaredSelectorsOf(leaf)!, under, now, stored, absent, overridesOf, had !== undefined, chainOf);
    const reach = write?.at && write.cascade ? scopeReachOf({ selectors, readSelectors, admitted, groups, chainOf }, leaf, under, write.at) : undefined;
    if (reach) next = resetScope(next, unsetScope(leaf) ?? PREF_NO_MEMBER, { ...reach, cascade: true, belowOnly: true });
    if (stored === undefined) storeCleared(path, leaf, next);
    else store(path, next);
  };
  return {
    set,
    store,
    unsetScope,
    pin: (path, leaf, held) => {
      if (held === undefined && canPinEmpty(leaf)) cache.set(path, emptyRecord(version));
      else store(path, mapScopeValues(held, (value) => encodeInfinity(leaf, value)));
    },
  };
}
