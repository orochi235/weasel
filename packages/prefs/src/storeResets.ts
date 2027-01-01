// How leaves are put back, whole or one option at a time, and turned auto or
// pinned: as the schema starts them in a store with one layer, and as whatever
// lies behind has them for a layer among several.

import { isPrefScope, type PrefLeaf, type PrefSelection } from '@weasel-js/prefs-schema';
import { mapScopeValues, PREF_NO_MEMBER } from '@weasel-js/prefs-schema/internal';
import { prefStartsAuto } from './autoReset';
import { mayHold, type LayerCache, type StoreLayer } from './layers';
import type { LayerSnapshots } from './layeredSource';
import type { LayerQueries, LayerRead, PrefReading } from './layerQueries';
import { emptyMemberOf, leafRecordOf, storedAsMember } from './leafRecord';
import type { PrefsMigration } from './migrated';
import { ownHeldOf, type OwnHeld, ownWrites, type OwnWritesSource } from './ownWrites';
import { repairedOverridesOf } from './repairedOverrides';
import { readValue } from './readAt';
import { originOf, scopeGivenBy } from './scopeQueries';
import { sameHeld } from './sameLeafValue';
import { hasStoredMember, resetScope, sameScope, type ScopeReach } from './scopeReset';
import { readStored, resolveSelection, type ScopeCascade, scopeReachOf, type Snapshot, type SnapshotSource, unsetHeldOf } from './snapshot';
import { autoRecord, recordValue, stampRecord } from './stamp';
import { editKey, type LeafWrite, type prefWrites, recordWrite, type RecordWrite } from './storeWrites';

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
  /** The record a reset leaves a leaf, whole or, with `at`, at the options it names: none for `undefined`. One at options
   *  comes with how to make it again, since a record not read yet may hold what it takes away. Nothing for a leaf it
   *  does not reach. */
  resets(at: PrefSelection | undefined, cascade?: ScopeCascade): (path: string, leaf: PrefLeaf) => RecordWrite | { record: undefined; edit?: undefined } | undefined;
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
  /** What brings the records a late first read finds to `version`. */
  migrations: readonly PrefsMigration[];
  writes: ReturnType<typeof prefWrites>;
}

/** What a reset at some options reaches of each leaf that isn't auto, and the options it was asked under. */
interface ResetReach {
  of(leaf: PrefLeaf): ScopeReach | undefined;
  under: PrefSelection;
  now: PrefSelection;
}

/** What putting options back leaves a leaf at: nothing stored, or `held`. */
type AfterReset = { unset: true } | { unset: false; held: unknown };

/** What `reach` put back leaves of the pinned leaf, which holds `held`, where the schema gives `given`; `undefined`
 *  where it changes nothing. */
function afterReset(leaf: PrefLeaf, held: unknown, given: unknown, reach: ScopeReach): AfterReset | undefined {
  const next = resetScope(held, given, reach);
  if (next === held) return undefined;
  // Pinned empty, any split of it holds each option so.
  const left = held !== undefined ? next : mapScopeValues(next, (value) => (value === undefined ? emptyMemberOf(leaf) : value));
  const unset = !prefStartsAuto(leaf) && sameScope(left, given, reach);
  return unset ? { unset } : { unset, held: left };
}

/** The edits of a store with one layer. */
export function storeResets({ source, cache, current, version, migrations, writes }: StoreResetsSource): LeafEdits {
  const { leaves } = source;

  const reachAt = (now: Snapshot, at: PrefSelection, cascade?: ScopeCascade): ResetReach => {
    const under = resolveSelection(source, now.selectorsHeld, at);
    return {
      of: (leaf) => {
        const reach = scopeReachOf(source, leaf, under, at, cascade);
        return reach && { ...reach, unshared: writes.unsharedOf(leaf) };
      },
      under,
      now: now.selection,
    };
  };

  /** What a reset makes of what the leaf at `path` reads as holding, whatever its record holds that no read reaches. */
  const heldAfter = (now: Snapshot, path: string, { of }: ResetReach): AfterReset | undefined => {
    const leaf = leaves.get(path)!;
    const reach = now.auto.has(path) ? undefined : of(leaf);
    return reach && afterReset(leaf, now.held.get(path), scopeGivenBy(source, leaf), { ...reach, overridesOf: repairedOverridesOf(leaf, source.validators) });
  };

  /** What a reset leaves the leaf storing, where its record is `record`. */
  const storedAfter = (leaf: PrefLeaf, record: unknown, reach: ScopeReach | undefined): AfterReset | undefined => {
    const { is } = leafRecordOf(source, leaf, record);
    if (!reach || is === 'unset' || is === 'auto') return undefined;
    // The whole of it, with what no read reaches, which stays.
    const stored = is === 'value' ? storedAsMember(leaf, recordValue(record)) : undefined;
    // Read whole before anything is written: the check of a kind the app registered may throw.
    if (isPrefScope(stored)) readStored(source, leaf, stored, () => PREF_NO_MEMBER);
    return afterReset(leaf, stored, writes.unsetScope(leaf) ?? PREF_NO_MEMBER, { ...reach, overridesOf: writes.storedOverridesOf(leaf) });
  };

  /** What a reset leaves the leaf at `path` holding, read from what it leaves stored. */
  const readAfter = (path: string, leaf: PrefLeaf, { of }: ResetReach): AfterReset | undefined => {
    const left = storedAfter(leaf, cache.get(path), of(leaf));
    return !left || left.unset || left.held === undefined ? left : { unset: false, held: readStored(source, leaf, left.held, undefined, 'followed') };
  };

  return {
    set: writes.set,
    resets: (at, cascade) => {
      if (!at) return () => ({ record: undefined });
      const { of, under, now } = reachAt(current(), at, cascade);
      return (path, leaf) => {
        const reach = of(leaf);
        return reach && recordWrite(path, cache.get(path), editKey('reset', under, now, reach), migrations, (was) => {
          const left = storedAfter(leaf, was, reach);
          return left && { record: left.unset ? undefined : writes.recordOf(left.held) };
        });
      };
    },
    areAtReset: (at, cascade) => {
      const now = current();
      const reachOf = at && reachAt(now, at, cascade);
      return (path, leaf) => {
        if (reachOf) return heldAfter(now, path, reachOf) === undefined;
        const auto = now.auto.has(path);
        return auto === prefStartsAuto(leaf) && (auto || sameHeld(leaf, now.held.get(path), unsetHeldOf(source, leaf)));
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
      const unread = cache.unread?.() === true;
      if (!unread && now.auto.has(path) === next) return;
      const record = next ? (prefStartsAuto(leaf) ? undefined : autoRecord(version)) : writes.pinRecord(leaf, now.held.get(path));
      if (unread) editAuto(source, cache, migrations, path, leaf, next, record, prefStartsAuto(leaf));
      else cache.set(path, record);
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

/** Replay an explicit Auto request over the migrated record the first read finds. */
function editAuto(source: SnapshotSource, cache: LayerCache, migrations: readonly PrefsMigration[], path: string, leaf: PrefLeaf, next: boolean, record: unknown, startsAuto: boolean): void {
  const edited = recordWrite(path, cache.get(path), 'auto', migrations, (was) => {
    const { is } = leafRecordOf(source, leaf, was);
    return next || is === 'auto' || (is === 'unset' && startsAuto) ? { record } : undefined;
  });
  cache.edit(path, edited.record, edited.edit);
}

/** What the edits of one layer among several are made over. */
export interface LayerEditsSource extends OwnWritesSource {
  /** The layer's place in the store, 0 the nearest. */
  index: number;
  layersNow: () => readonly StoreLayer[];
  snapshots: LayerSnapshots;
  layered: LayerQueries;
}

/** The edits of one layer among several. A reset gives nothing back for what it takes away, so what lies behind is read. */
export function layerEdits({ index, layersNow, snapshots, layered, ...own }: LayerEditsSource): LeafEdits {
  const { source, cache, current, version, migrations } = own;
  const { set, pinRecord } = ownWrites(own);

  /** What a reset reaching `reach` leaves of `held`, which the layer holds for a leaf; nothing for `undefined`, where it
   *  reaches none of it. */
  const leavesAt = (leaf: PrefLeaf, reach: ScopeReach | undefined, { is, layer }: OwnHeld, held: unknown): { left: unknown } | undefined => {
    if (!reach || is === 'auto' || !layer.holds(held)) return undefined;
    const left = resetScope(held, PREF_NO_MEMBER, { ...reach, layer });
    if (left === held) return undefined;
    if (!hasStoredMember(left)) return { left: PREF_NO_MEMBER };
    return { left: is === 'empty' ? mapScopeValues(left, () => emptyMemberOf(leaf)) : left };
  };
  const reachAt = (at: PrefSelection, cascade?: ScopeCascade): ResetReach => {
    const { selectorsHeld, selection } = current();
    const under = resolveSelection(source, selectorsHeld, at);
    return { of: (leaf) => scopeReachOf(source, leaf, under, at, cascade), under, now: selection };
  };
  /** The record a reset leaves a leaf, none for `undefined`; nothing where it leaves the one there. */
  const recordAfter = (at: PrefSelection | undefined, cascade?: ScopeCascade) => {
    const reached = at && reachAt(at, cascade);
    return (path: string, leaf: PrefLeaf): RecordWrite | { record: undefined; edit?: undefined } | undefined => {
      if (!reached) return { record: undefined };
      const reach = reached.of(leaf);
      return reach && recordWrite(path, cache.get(path), editKey('reset', reached.under, reached.now, reach), migrations, (was) => {
        const held = ownHeldOf(source, leaf, was);
        const after = leavesAt(leaf, reach, held, held.stored);
        return after && { record: after.left === PREF_NO_MEMBER ? undefined : stampRecord(after.left, version) };
      });
    };
  };

  return {
    set,
    setAuto: (path, leaf, next) => {
      const now = snapshots.from(index);
      const unread = cache.unread?.() === true;
      const behindUnread = layersNow().some(({ name, cache: behind }, at) => at > index && mayHold(leaf, name) && behind.unread?.() === true);
      if (!unread && !behindUnread && now.auto.has(path) === next) return;
      const record = next ? autoRecord(version) : pinRecord(leaf, now.held.get(path));
      if (unread) editAuto(source, cache, migrations, path, leaf, next, record, true);
      else cache.set(path, record);
    },
    resets: recordAfter,
    areAtReset: (at, cascade) => {
      const reached = at && reachAt(at, cascade);
      return (path, leaf) => {
        const held = ownHeldOf(source, leaf, cache.get(path));
        return reached ? leavesAt(leaf, reached.of(leaf), held, held.kept) === undefined : held.is !== 'auto' && !held.layer.holds(held.stored);
      };
    },
    resetReading: (path, leaf, read) => {
      const change = recordAfter(read?.at, read?.cascade)(path, leaf);
      return layered.reading(path, readAfterReset(read), change && snapshots.supposing(index, path, change.record));
    },
  };
}
