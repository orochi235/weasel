// How a store's leaves are put back as the schema starts them, whole or one
// option at a time, and turned auto or pinned.

import { deepEqual } from '@weasel-js/registry';
import type { PrefLeaf, PrefSelection } from '@weasel-js/prefs-schema';
import { isPrefScope } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER } from '@weasel-js/prefs-schema/internal';
import { prefCanAuto, prefStartsAuto } from './autoReset';
import { canPinEmpty, leafRecordOf } from './leafRecord';
import { readValue } from './readAt';
import { originOf, type PrefOrigin, scopeGivenBy } from './scopeQueries';
import { resetScope, sameScope, type ScopeReach, withoutEmpty } from './scopeReset';
import { readStored, resolveSelection, scopeReachOf, type Snapshot, type SnapshotSource, unsetHeldOf } from './snapshot';
import { autoRecord } from './stamp';
import type { prefWrites } from './storeWrites';

/** What a store's resets are made over. */
export interface StoreResetsSource {
  source: SnapshotSource;
  current: () => Snapshot;
  /** The schema version a mark written is in. */
  version: number;
  writes: Pick<ReturnType<typeof prefWrites>, 'pin' | 'store' | 'unsetScope'>;
  /** Tells subscribers once of all a function writes. */
  batch: (write: () => void) => void;
  warnIfClosed: (path: string | undefined) => void;
}

type At = { at?: PrefSelection };

type ReachOf = (path: string) => ScopeReach | undefined;

/** What putting options back leaves a leaf at: nothing stored, or `held`. */
type AfterReset = { unset: true } | { unset: false; held: unknown };

/** What `reach` put back leaves of the pinned leaf, which holds `held`, where the schema gives `given`; `undefined`
 *  where it changes nothing. */
function afterReset(leaf: PrefLeaf, held: unknown, given: unknown, reach: ScopeReach): AfterReset | undefined {
  const next = resetScope(held, given, reach);
  if (next === held) return undefined;
  // Pinned empty, where any split of it would hold the empty value for each option.
  const left = held === undefined ? withoutEmpty(next) : next;
  const unset = !prefStartsAuto(leaf) && sameScope(left, given, reach.overridesOf);
  return unset ? { unset } : { unset, held: left };
}

/** A store's `reset`, `isAtReset`, `resetReading`, and `setAuto`. */
export function storeResets({ source, current, version, writes, batch, warnIfClosed }: StoreResetsSource): {
  reset: (path?: string, write?: At & { cascade?: boolean }) => void;
  isAtReset: (path?: string, read?: At) => boolean;
  resetReading: (path: string, read?: At) => { value: unknown; origin: PrefOrigin };
  setAuto: (path: string, next: boolean) => void;
} {
  const { leaves, cache } = source;

  /** What a reset at `at` reaches of the leaf at each path; nothing of one that is auto. */
  const reachAt = (now: Snapshot, at: PrefSelection, cascade = false): ReachOf => {
    const under = resolveSelection(source, now.selectorsHeld, at);
    return (path) => {
      const reach = now.auto.has(path) ? undefined : scopeReachOf(source, leaves.get(path)!, under, at);
      return reach && { ...reach, cascade };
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
    reset: (path, write) => {
      warnIfClosed(path);
      const under = leavesUnder(leaves.keys(), path);
      if (path !== undefined && under.length === 0) console.warn(`[prefs] no leaf at or under "${path}"; ignoring the reset`);
      const at = write?.at;
      if (!at) {
        for (const p of under) cache.delete(p);
        return;
      }
      const reachOf = reachAt(current(), at, write.cascade);
      // Settled for every leaf before any is written: the check of a kind the app registered may throw.
      const after = under.map((p) => [p, storedAfter(p, reachOf)] as const);
      batch(() => {
        for (const [p, left] of after) {
          if (left?.unset) cache.delete(p);
          else if (left) writes.store(p, left.held);
        }
      });
    },
    isAtReset: (path, read) => {
      const now = current();
      const reachOf = read?.at && reachAt(now, read.at);
      return leavesUnder(leaves.keys(), path).every((p) => {
        if (reachOf) return heldAfter(now, p, reachOf) === undefined;
        const leaf = leaves.get(p)!;
        const auto = now.auto.has(p);
        return auto === prefStartsAuto(leaf) && (auto || deepEqual(now.held.get(p), unsetHeldOf(source, leaf)));
      });
    },
    resetReading: (path, read) => {
      const now = current();
      const leaf = leaves.get(path);
      const left: AfterReset | undefined = !leaf ? undefined : read?.at ? readAfter(path, leaf, reachAt(now, read.at)) : { unset: true };
      const then = leaf && left ? snapshotWith(source, now, path, leaf, left) : now;
      return { value: readValue(source, then, path, { at: read?.at ?? {} }), origin: originOf(source, then, path, read) };
    },
    setAuto: (path, next) => {
      warnIfClosed(path);
      const leaf = leaves.get(path);
      if (!leaf || !prefCanAuto(leaf)) {
        console.warn(`[prefs] "${path}" cannot be auto; ignoring the write`);
        return;
      }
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

/** The leaf paths at or under `path`; every one with no path, or the root's, `''`. */
function leavesUnder(paths: Iterable<string>, path: string | undefined): string[] {
  return [...paths].filter((p) => path === undefined || path === '' || p === path || p.startsWith(`${path}.`));
}
