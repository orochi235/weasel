// How leaves are put back, whole or one option at a time, and turned auto or
// pinned: as the schema starts them in a store with one layer, and as whatever
// lies behind has them for a layer among several.

import { deepEqual } from '@weasel-js/registry';
import type { PrefLeaf, PrefSelection } from '@weasel-js/prefs-schema';
import { isPrefScope } from '@weasel-js/prefs-schema';
import { mapScopeValues, PREF_NO_MEMBER } from '@weasel-js/prefs-schema/internal';
import { prefStartsAuto } from './autoReset';
import type { LayerCache } from './layers';
import type { LayerSnapshots } from './layeredSource';
import type { LayerQueries, LayerRead, PrefReading } from './layerQueries';
import { canPinEmpty, leafRecordOf } from './leafRecord';
import { readValue } from './readAt';
import { originOf, scopeGivenBy } from './scopeQueries';
import { resetScope, sameScope, type ScopeReach, withoutEmpty } from './scopeReset';
import { readStored, resolveSelection, type ScopeCascade, scopeReachOf, type Snapshot, type SnapshotSource, unsetHeldOf } from './snapshot';
import { autoRecord, stampRecord } from './stamp';
import { canClearOption, type LeafWrite, ownHeldOf, type OwnHeld, ownWrites, type OwnWritesSource, type prefWrites } from './storeWrites';

/** What a question about a reset names of it. */
export interface ResetRead extends LayerRead {
  cascade?: ScopeCascade;
  /** What `resetReading` then reads at, where not at `at`. */
  readAt?: PrefSelection;
}

/** The read `resetReading` makes once the reset `read` names is made. */
export const readAfterReset = (read: ResetRead | undefined): LayerRead | undefined => read && { at: read.readAt ?? read.at, layer: read.layer };

/** What can be done to the leaves of one layer that a write to it may change. */
export interface LeafEdits {
  set(path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite): void;
  setAuto(path: string, leaf: PrefLeaf, next: boolean): void;
  /** The record a reset leaves a leaf, whole or, with `at`, at the options it names: none for `undefined`. Nothing for a
   *  leaf it does not reach. */
  resets(at: PrefSelection | undefined, cascade?: ScopeCascade): (path: string, leaf: PrefLeaf) => { record: unknown } | undefined;
  /** Whether that reset would change nothing. */
  areAtReset(at: PrefSelection | undefined, cascade?: ScopeCascade): (path: string, leaf: PrefLeaf) => boolean;
  /** What a read answers after a reset at what it names. */
  resetReading(path: string, leaf: PrefLeaf, read?: ResetRead): PrefReading;
}

/** What the resets of a store with one layer are made over. */
export interface StoreResetsSource {
  source: SnapshotSource;
  /** The layer's own. */
  cache: LayerCache;
  current: () => Snapshot;
  /** The schema version a mark written is in. */
  version: number;
  writes: ReturnType<typeof prefWrites>;
}

type ReachOf = (path: string) => ScopeReach | undefined;

/** What putting options back leaves a leaf at: nothing stored, or `held`. */
type AfterReset = { unset: true } | { unset: false; held: unknown };

/** What `reach` put back leaves of the pinned leaf, which holds `held`, where the schema gives `given`; `undefined`
 *  where it changes nothing. */
function afterReset(leaf: PrefLeaf, held: unknown, given: unknown, reach: ScopeReach): AfterReset | undefined {
  const next = resetScope(held, given, reach);
  if (next === held) return undefined;
  // Pinned empty, any split of it holds the empty value for each option, which a record keeps as `null` where it can.
  const left = held !== undefined ? next : canClearOption(leaf) ? mapScopeValues(next, (value) => value ?? null) : withoutEmpty(next);
  const unset = !prefStartsAuto(leaf) && sameScope(left, given, reach.overridesOf);
  return unset ? { unset } : { unset, held: left };
}

/** The edits of a store with one layer. */
export function storeResets({ source, cache, current, version, writes }: StoreResetsSource): LeafEdits {
  const { leaves } = source;

  /** What a reset at `at` reaches of the leaf at each path; nothing of one that is auto. */
  const reachAt = (now: Snapshot, at: PrefSelection, cascade?: ScopeCascade): ReachOf => {
    const under = resolveSelection(source, now.selectorsHeld, at);
    return (path) => {
      const leaf = leaves.get(path)!;
      const reach = now.auto.has(path) ? undefined : scopeReachOf(source, leaf, under, at, cascade);
      return reach && { ...reach, unshared: writes.unsharedOf(leaf) };
    };
  };

  /** What a reset makes of what the leaf at `path` reads as holding, whatever its record holds that no read reaches. */
  const heldAfter = (now: Snapshot, path: string, reachOf: ReachOf): AfterReset | undefined => {
    const leaf = leaves.get(path)!;
    const reach = reachOf(path);
    return reach && afterReset(leaf, now.held.get(path), scopeGivenBy(source, leaf), reach);
  };

  /** What a reset leaves the leaf at `path` storing. */
  const storedAfter = (path: string, reachOf: ReachOf): AfterReset | undefined => {
    const leaf = leaves.get(path)!;
    const reach = reachOf(path);
    const record = leafRecordOf(cache, path, leaf);
    if (!reach || record.is === 'unset') return undefined;
    const stored = record.is === 'value' ? record.value : undefined;
    // A record split by a selector the schema lacks reads as nothing stored.
    if (isPrefScope(stored) && readStored(source, leaf, stored, () => PREF_NO_MEMBER) === PREF_NO_MEMBER) return undefined;
    return afterReset(leaf, stored, writes.unsetScope(leaf) ?? PREF_NO_MEMBER, reach);
  };

  /** What a reset leaves the leaf at `path` holding, read from what it leaves stored. */
  const readAfter = (path: string, leaf: PrefLeaf, reachOf: ReachOf): AfterReset | undefined => {
    const left = storedAfter(path, reachOf);
    return !left || left.unset || left.held === undefined ? left : { unset: false, held: readStored(source, leaf, left.held) };
  };

  return {
    set: writes.set,
    resets: (at, cascade) => {
      const reachOf = at && reachAt(current(), at, cascade);
      return (path) => {
        const left: AfterReset | undefined = reachOf ? storedAfter(path, reachOf) : { unset: true };
        return left && { record: left.unset ? undefined : writes.recordOf(left.held) };
      };
    },
    areAtReset: (at, cascade) => {
      const now = current();
      const reachOf = at && reachAt(now, at, cascade);
      return (path, leaf) => {
        if (reachOf) return heldAfter(now, path, reachOf) === undefined;
        const auto = now.auto.has(path);
        return auto === prefStartsAuto(leaf) && (auto || deepEqual(now.held.get(path), unsetHeldOf(source, leaf)));
      };
    },
    resetReading: (path, leaf, read) => {
      const now = current();
      const left: AfterReset | undefined = read?.at ? readAfter(path, leaf, reachAt(now, read.at, read.cascade)) : { unset: true };
      const then = left ? snapshotWith(source, now, path, leaf, left) : now;
      const { at } = readAfterReset(read) ?? {};
      return { value: readValue(source, then, path, { at: at ?? {} }), origin: originOf(source, then, path, { at }) };
    },
    setAuto: (path, leaf, next) => {
      const now = current();
      if (now.auto.has(path) === next) return;
      if (!next) {
        const held = now.held.get(path);
        writes.pin(path, leaf, held === undefined && !canPinEmpty(leaf) ? leaf.default : held);
      }
      else if (prefStartsAuto(leaf)) cache.delete(path);
      else cache.set(path, autoRecord(version));
    },
  };
}

/** What `now` would hold with the leaf at `path` left at `left`: enough of a snapshot to read under named options. */
function snapshotWith(source: SnapshotSource, now: Snapshot, path: string, leaf: PrefLeaf, left: AfterReset): Snapshot {
  const held = new Map(now.held).set(path, left.unset ? unsetHeldOf(source, leaf) : left.held);
  const unset = new Set(now.unset);
  const auto = new Set(now.auto);
  if (left.unset) unset.add(path);
  else unset.delete(path);
  if (left.unset && prefStartsAuto(leaf)) auto.add(path);
  else auto.delete(path);
  return { ...now, held, selectorsHeld: held, unset, auto, selection: resolveSelection(source, held), underAt: new Map() };
}

/** What the edits of one layer among several are made over. */
export interface LayerEditsSource extends OwnWritesSource {
  /** The layer's place in the store, 0 the nearest. */
  index: number;
  snapshots: LayerSnapshots;
  layered: LayerQueries;
}

/** The edits of one layer among several. A reset gives nothing back for what it takes away, so what lies behind is read. */
export function layerEdits({ index, snapshots, layered, ...own }: LayerEditsSource): LeafEdits {
  const { source, cache, current, version } = own;
  const { set, pin } = ownWrites(own);

  /** What a reset at `at` leaves of `held`, which the layer holds for a leaf; nothing for `undefined`, where it reaches none of it. */
  const leavesAt = (at: PrefSelection, cascade?: ScopeCascade) => {
    const under = resolveSelection(source, current().selectorsHeld, at);
    return (leaf: PrefLeaf, { is, layer }: OwnHeld, held: unknown): { left: unknown } | undefined => {
      const reach = is !== 'auto' && layer.holds(held) ? scopeReachOf(source, leaf, under, at, cascade) : undefined;
      if (!reach) return undefined;
      const left = resetScope(held, PREF_NO_MEMBER, { ...reach, layer });
      if (left === held) return undefined;
      if (!layer.holds(left)) return { left: PREF_NO_MEMBER };
      if (is !== 'empty') return { left };
      // Empty at every option, it can be left so at some only where a record can say it of each.
      return canClearOption(leaf) ? { left: mapScopeValues(left, () => null) } : undefined;
    };
  };
  /** The record a reset leaves a leaf, none for `undefined`; nothing where it leaves the one there. */
  const recordAfter = (at: PrefSelection | undefined, cascade?: ScopeCascade) => {
    const leaves = at && leavesAt(at, cascade);
    return (path: string, leaf: PrefLeaf): { record: unknown } | undefined => {
      if (!leaves) return { record: undefined };
      const held = ownHeldOf(source, cache, path, leaf);
      const after = leaves(leaf, held, held.stored);
      return after && { record: after.left === PREF_NO_MEMBER ? undefined : stampRecord(after.left, version) };
    };
  };

  return {
    set,
    setAuto: (path, leaf, next) => {
      const now = snapshots.from(index);
      if (now.auto.has(path) === next) return;
      if (next) cache.set(path, autoRecord(version));
      else pin(path, leaf, now.held.get(path));
    },
    resets: recordAfter,
    areAtReset: (at, cascade) => {
      const leaves = at && leavesAt(at, cascade);
      return (path, leaf) => {
        const held = ownHeldOf(source, cache, path, leaf);
        return leaves ? leaves(leaf, held, held.kept) === undefined : held.is !== 'auto' && !held.layer.holds(held.stored);
      };
    },
    resetReading: (path, leaf, read) => {
      const change = recordAfter(read?.at, read?.cascade)(path, leaf);
      return layered.reading(path, readAfterReset(read), change && snapshots.supposing(index, path, change.record));
    },
  };
}
