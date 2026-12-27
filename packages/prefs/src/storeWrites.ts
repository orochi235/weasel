// What a write stores: a value encoded for storage, into the value the selectors
// name where the pref is scoped. A store with one layer keeps what the schema
// gives beside it; a layer among several holds only what was written to it.

import { getOwn, setOwn } from '@weasel-js/registry';
import { prefChildrenOf, prefOverrideOptions, prefSectionLeaves, prefValueAbsent, type PrefList, isPrefScope, PREF_ELSE, type PrefChainOf, type PrefScope, type PrefSelection, type PrefMap, type PrefLeaf, type PrefObject, prefScopedDefault, prefVariantOf, type PrefUnion, prefObjectField, prefObjectWithField } from '@weasel-js/prefs-schema';
import { dropUnlisted, mapScopeValues, PREF_NO_MEMBER, prefIsClearable, prefScopeSupplier, repairScope, writeDeclared, prefOverridesLookup, declaredSelectorsOf } from '@weasel-js/prefs-schema/internal';
import { type LayerReach, ownMemberOf, resetScope, schemaAt, stopsOf, withMember } from './scopeReset';
import { scopeGivenBy } from './scopeQueries';
import { holdersOf, knownSelectorsOf, readStored, resolveSelection, scopeReachOf, type ScopeCascade, type Snapshot, type SnapshotSource } from './snapshot';
import { prefStartsAuto } from './autoReset';
import { holdsValue, keptOf, withoutEmptied } from './layeredSource';
import { askLayers } from './layerQueries';
import { fitsPrefLeaf, type LayerCache } from './layers';
import { canPinEmpty, type LeafRecord, leafRecordOf } from './leafRecord';
import { repairedOverridesOf } from './repairedOverrides';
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

/** Whether one option of a split leaf can be stored as holding nothing: `null` reads as nothing there. */
export const canClearOption = (leaf: PrefLeaf): boolean => prefIsClearable(leaf) && prefValueAbsent(leaf, null);

/** How a write lands: at the options `at` names, and with `cascade` on those below them too. */
export interface LeafWrite {
  at?: PrefSelection;
  cascade?: ScopeCascade;
}

/** What the writes of a store with one layer are made over. */
export interface PrefWritesSource {
  /** The layer's own. */
  cache: LayerCache;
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
}

/** The `set` of a store with one layer. */
export function prefWrites({ cache, selectors, readSelectors, admitted, groups, chainOf, version, selection, autoHeld }: PrefWritesSource): {
  set: (path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite) => void;
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
  /** The record of `stored`, already as a record holds it: none, `undefined`, for nothing. */
  recordOf: (stored: unknown) => unknown;
  /** The leaf's split default as a record holds it, where it has one it can hold. */
  unsetScope: (leaf: PrefLeaf) => unknown;
  /** What an option of the leaf reads where nothing is shared, as a record holds it; `PREF_NO_MEMBER` where none can. */
  unsharedOf: (leaf: PrefLeaf) => unknown;
} {
  /** The leaf's split default as stored, where it has one it can hold. */
  const unsetScope = (leaf: PrefLeaf): unknown => {
    const scope = prefScopedDefault(leaf);
    const axes = declaredSelectorsOf(leaf);
    if (scope === undefined || !axes?.length) return undefined;
    return repairScope(scope, axes, (by) => holdersOf({ selectors, admitted, groups }, by), (member) => encodeInfinity(leaf, member), prefOverridesLookup(leaf));
  };
  const unsharedOf = (leaf: PrefLeaf): unknown => (leaf.default !== undefined ? encodeInfinity(leaf, leaf.default) : canClearOption(leaf) ? null : PREF_NO_MEMBER);
  /** `stored` where the store can read it, else what it reads instead: a scope split by a selector the schema lacks
   *  reads as nothing stored, and a write kept on top of it would read so too. */
  const readable = (leaf: PrefLeaf, stored: unknown): unknown => {
    if (!isPrefScope(stored)) return stored;
    const read = repairScope(stored, knownSelectorsOf({ selectors, readSelectors, admitted }), (by) => holdersOf({ selectors, readSelectors, admitted, groups }, by), (member) => member, prefOverridesLookup(leaf));
    return read === undefined ? unsetScope(leaf) : stored;
  };
  // Unset is stored as nothing, which a stamp would turn into something.
  const recordOf = (stored: unknown): unknown => (stored === undefined ? undefined : stampRecord(stored, version));
  const store = (path: string, stored: unknown): void => cache.set(path, recordOf(stored));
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
    if (record.is === 'unset') return unsetScope(leaf);
    // Empty for every option, which each but the one written stays.
    return canClearOption(leaf) ? null : undefined;
  };
  const set = (path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite): void => {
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
    if (stored === undefined && canClearOption(leaf) && leafRecordOf(cache, path, leaf).is === 'empty') return;
    const had = baseOf(path, leaf);
    const now = selection();
    const under = write?.at ? selection(write.at) : now;
    const overridesOf = prefOverridesLookup(leaf);
    const absent = encodeInfinity(leaf, leaf.default);
    const unshared = unsharedOf(leaf);
    let next = writeDeclared(dropUnlisted(had, overridesOf), declaredSelectorsOf(leaf)!, under, now, stored, absent, overridesOf, had !== undefined, chainOf, had === undefined ? PREF_NO_MEMBER : unshared);
    const reach = write?.at && write.cascade ? scopeReachOf({ selectors, readSelectors, admitted, groups, chainOf }, leaf, under, write.at, write.cascade) : undefined;
    if (reach?.cascade.size) next = resetScope(next, unsetScope(leaf) ?? PREF_NO_MEMBER, { ...reach, belowOnly: true, unshared });
    if (stored === undefined) storeCleared(path, leaf, next);
    else store(path, next);
  };
  return {
    set,
    recordOf,
    unsetScope,
    unsharedOf,
    pin: (path, leaf, held) => {
      if (held === undefined && canPinEmpty(leaf)) cache.set(path, emptyRecord(version));
      else store(path, mapScopeValues(held, (value) => encodeInfinity(leaf, value)));
    },
  };
}

/** What a record marked empty holds, for every option. */
const PINNED_EMPTY = Symbol('pinned empty');

/** What one layer of several holds for a leaf. */
export interface OwnHeld {
  is: LeafRecord['is'];
  /** The value as its record has it, or {@link PINNED_EMPTY}: `PREF_NO_MEMBER` where it has none a store can read. */
  stored: unknown;
  /** `stored` with what does not fit the leaf left out. */
  kept: unknown;
  layer: LayerReach;
}

/** What `cache`, one layer's, holds for the leaf at `path`. */
export function ownHeldOf(source: SnapshotSource, cache: LayerCache, path: string, leaf: PrefLeaf): OwnHeld {
  const fitting = (value: unknown): unknown => (value === PINNED_EMPTY || fitsPrefLeaf(leaf, value, source.validators) ? value : PREF_NO_MEMBER);
  const kept = (held: unknown): unknown => (held === PREF_NO_MEMBER ? held : keptOf(source, leaf, held, fitting));
  const layer: LayerReach = { schema: scopeGivenBy(source, leaf), kept, holds: (held) => holdsValue(kept(held)) };
  const record = leafRecordOf(cache, path, leaf);
  const value = record.is === 'value' ? record.value : record.is === 'empty' ? PINNED_EMPTY : PREF_NO_MEMBER;
  const isRead = isPrefScope(value) ? readStored(source, leaf, value, () => PREF_NO_MEMBER) !== PREF_NO_MEMBER : layer.holds(value);
  const stored = isRead ? value : PREF_NO_MEMBER;
  return { is: record.is, stored, kept: kept(stored), layer };
}

/** What pinning the leaf in one layer among several stores for `held`, which it reads as while auto: a value for every
 *  option its record would otherwise leave to a layer behind it. `PREF_NO_MEMBER` where `held` is nothing at every one. */
export function pinnedOf(source: SnapshotSource, leaf: PrefLeaf, held: unknown): unknown {
  const { chainOf } = source;
  const lists = repairedOverridesOf(leaf, source.validators);
  const filled = (value: unknown, schema: unknown): unknown => {
    if (value === PREF_NO_MEMBER && leaf.default !== undefined) return encodeInfinity(leaf, leaf.default);
    if (value === undefined || value === PREF_NO_MEMBER) return canClearOption(leaf) ? null : PREF_NO_MEMBER;
    if (!isPrefScope(value)) return encodeInfinity(leaf, value);
    const by = value.$by;
    return [...new Set([...Object.keys(value.$in), ...stopsOf(schema, by, lists), PREF_ELSE])].reduce<PrefScope>((out, option) =>
      withMember(out, option, filled(prefScopeSupplier(value, option, lists, chainOf).value, schemaAt(schema, by, option, lists, chainOf))), { $by: by, $in: {} });
  };
  const whole = held === undefined ? PREF_NO_MEMBER : filled(held, scopeGivenBy(source, leaf));
  return holdsValue(whole) ? whole : PREF_NO_MEMBER;
}

/** What the writes of one layer among several are made over. */
export interface OwnWritesSource {
  source: SnapshotSource;
  /** The layer's own. */
  cache: LayerCache;
  /** What every layer together reads as. */
  current: () => Snapshot;
  /** The schema version a value written is in. */
  version: number;
}

/** The `set` of one layer among several. It stores the option written, on top of what the layer's own record holds. */
export function ownWrites({ source, cache, current, version }: OwnWritesSource): {
  set: (path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite) => void;
  /** Pins the leaf at `held`, what it reads as while auto. */
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
} {
  const { chainOf } = source;
  /** Store `stored`, or nothing for `PREF_NO_MEMBER`. */
  const store = (path: string, stored: unknown): void => cache.set(path, stored === undefined || stored === PREF_NO_MEMBER ? undefined : stampRecord(stored, version));
  const storeEmpty = (path: string, leaf: PrefLeaf): void => cache.set(path, canPinEmpty(leaf) ? emptyRecord(version) : undefined);

  /** `held` without what a closed list leaves out, nor any split that empties: its option follows again. */
  const listed = (held: unknown, overridesOf: ReturnType<typeof prefOverridesLookup>): unknown => withoutEmptied(dropUnlisted(held, overridesOf), held);

  /**
   * What the layer holds once `next` is written where `under` names, `PREF_NO_MEMBER` leaving nothing there. It is split
   * as the pref declares, and further only by what the layer or the schema already splits. Nothing the schema gives is
   * copied in: an option it gives a value, or a list proposes one for, takes a plain value being split only because it
   * read that value. Clearing an option that held nothing answers `stored` itself, unchanged.
   */
  const written = (leaf: PrefLeaf, own: Pick<OwnHeld, 'stored' | 'kept' | 'layer'>, under: PrefSelection, next: unknown): unknown => {
    const lists = repairedOverridesOf(leaf, source.validators);
    /** The option a write at `option` lands on: its nearest that a closed list names, else the shared value. */
    const landing = (by: string, option: string | undefined): string => {
      if (option === undefined || option === PREF_ELSE) return PREF_ELSE;
      const list = lists(by);
      const named = list && prefOverrideOptions(list);
      return (chainOf ? chainOf(by, option) : [option]).find((id) => !named || named.includes(id)) ?? PREF_ELSE;
    };
    const splitBy = (by: string, shared: unknown, schema: unknown): PrefScope => {
      const scope: PrefScope = { $by: by, $in: {} };
      return shared === PREF_NO_MEMBER ? scope : stopsOf(schema, by, lists).reduce((out, option) => withMember(out, option, shared), withMember(scope, PREF_ELSE, shared));
    };
    /** What the schema itself holds at the very option. */
    const givenOf = (schema: unknown, by: string, option: string): unknown => {
      if (isPrefScope(schema) && schema.$by === by && Object.hasOwn(schema.$in, option)) return schema.$in[option];
      const { proposed, value } = prefScopeSupplier({ $by: by, $in: {} }, option, lists);
      return proposed ? value : PREF_NO_MEMBER;
    };
    const walk = (stored: unknown, kept: unknown, schema: unknown, [by, ...inner]: readonly string[]): unknown => {
      if (by === undefined) return next;
      const isSplit = isPrefScope(stored) && stored.$by === by;
      const read = (): unknown => {
        const { index, value } = askLayers([kept], schema, current().selection, lists, chainOf);
        return index < 0 ? PREF_NO_MEMBER : value;
      };
      const scope = isSplit ? stored : splitBy(by, isPrefScope(kept) ? read() : kept, schema);
      const option = landing(by, getOwn(under, by));
      const was = ownMemberOf(scope, by, option);
      const held = isSplit ? (isPrefScope(kept) ? ownMemberOf(kept, by, option) : PREF_NO_MEMBER) : was;
      const splits = held === PREF_NO_MEMBER && next !== PREF_NO_MEMBER ? givenOf(schema, by, option) : held;
      const goesOn = option === PREF_ELSE || (isPrefScope(splits) && splits.$by === inner[0]);
      const member = goesOn ? walk(held === PREF_NO_MEMBER ? held : was, held, schemaAt(schema, by, option, lists, chainOf), inner) : next;
      if (next !== PREF_NO_MEMBER) return withMember(scope, option, member);
      const left = isPrefScope(member) && !own.layer.holds(member) ? PREF_NO_MEMBER : member;
      return left === was ? stored : withMember(scope, option, left);
    };
    return walk(own.stored, own.kept, own.layer.schema, declaredSelectorsOf(leaf)!);
  };

  return {
    set: (path, leaf, value, write) => {
      const overridesOf = prefOverridesLookup(leaf);
      if (isPrefScope(value)) {
        const encoded = mapScopeValues(value, (member) => (member === undefined && canClearOption(leaf) ? null : encodeInfinity(leaf, member)));
        const whole = dropCleared(listed(encoded, overridesOf), overridesOf);
        if (whole === undefined) storeEmpty(path, leaf);
        else store(path, holdsValue(whole) ? whole : PREF_NO_MEMBER);
        return;
      }
      const encoded = encodeInfinity(leaf, value);
      if (!declaredSelectorsOf(leaf)?.length) {
        if (encoded === undefined) storeEmpty(path, leaf);
        else store(path, encoded);
        return;
      }
      const own = ownHeldOf(source, cache, path, leaf);
      // Every option reads nothing already.
      if (encoded === undefined && own.is === 'empty') return;
      // Marked empty, it holds that for every option, and keeps it at each but the one written where a record can say so.
      const unsplit = own.is === 'empty' && canClearOption(leaf) ? null : PREF_NO_MEMBER;
      const base = own.is === 'value' ? { ...own, stored: listed(own.stored, overridesOf) } : { ...own, stored: unsplit, kept: unsplit };
      const next = encoded !== undefined ? encoded : canClearOption(leaf) ? null : PREF_NO_MEMBER;
      const now = current();
      const under = write?.at ? resolveSelection(source, now.selectorsHeld, write.at) : now.selection;
      const reach = write?.at && write.cascade ? scopeReachOf(source, leaf, under, write.at, write.cascade) : undefined;
      const wrote = written(leaf, base, under, next);
      const left = reach?.cascade.size ? resetScope(wrote, PREF_NO_MEMBER, { ...reach, belowOnly: true, layer: own.layer }) : wrote;
      if (next !== PREF_NO_MEMBER) store(path, left);
      else if (left !== base.stored || own.is === 'auto') store(path, own.layer.holds(left) ? left : PREF_NO_MEMBER);
    },
    pin: (path, leaf, held) => {
      const whole = pinnedOf(source, leaf, held);
      if (whole !== PREF_NO_MEMBER) store(path, whole);
      else if (canPinEmpty(leaf)) storeEmpty(path, leaf);
      else store(path, encodeInfinity(leaf, leaf.default));
    },
  };
}
