// How a store's leaves are put back as the schema starts them, and turned auto
// or pinned.

import { deepEqual } from '@weasel-js/registry';
import type { PrefLeaf } from '@weasel-js/prefs-schema';
import { prefCanAuto, prefStartsAuto } from './autoReset';
import { canPinEmpty } from './leafRecord';
import { unsetHeldOf, type Snapshot, type SnapshotSource } from './snapshot';
import { autoRecord } from './stamp';

/** What a store's resets are made over. */
export interface StoreResetsSource {
  source: SnapshotSource;
  current: () => Snapshot;
  /** The schema version a mark written is in. */
  version: number;
  /** Store `held` as the leaf's value. */
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `reset`, `isAtReset`, and `setAuto`. */
export function storeResets({ source, current, version, pin, warnIfClosed }: StoreResetsSource): {
  reset: (path?: string) => void;
  isAtReset: (path?: string) => boolean;
  setAuto: (path: string, next: boolean) => void;
} {
  const { leaves, cache } = source;
  return {
    reset: (path) => {
      warnIfClosed(path);
      const under = leavesUnder(leaves.keys(), path);
      if (path !== undefined && under.length === 0) console.warn(`[prefs] no leaf at or under "${path}"; ignoring the reset`);
      for (const p of under) cache.delete(p);
    },
    isAtReset: (path) => {
      const now = current();
      return leavesUnder(leaves.keys(), path).every((p) => {
        const leaf = leaves.get(p)!;
        const auto = now.auto.has(p);
        return auto === prefStartsAuto(leaf) && (auto || deepEqual(now.held.get(p), unsetHeldOf(source, leaf)));
      });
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
        pin(path, leaf, held === undefined && !canPinEmpty(leaf) ? leaf.default : held);
      }
      else if (prefStartsAuto(leaf)) cache.delete(path);
      else cache.set(path, autoRecord(version));
    },
  };
}

/** The leaf paths at or under `path`; every one with no path, or the root's, `''`. */
function leavesUnder(paths: Iterable<string>, path: string | undefined): string[] {
  return [...paths].filter((p) => path === undefined || path === '' || p === path || p.startsWith(`${path}.`));
}
