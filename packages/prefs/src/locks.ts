// Locking leaves against every layer of a store but one, and taking that back.

import { LOCKS_RECORD, type PrefLeaf } from '@weasel-js/prefs-schema';
import { storeLateLocks } from './lateLocks';
import { isLockedBy, leavesUnder, locksIn, mayHold, type StoreLayer } from './layers';
import type { PrefsMigration } from './migrated';
import { stampRecord } from './stamp';

/** What a store's locks are made over. */
export interface StoreLocksSource {
  leaves: ReadonlyMap<string, PrefLeaf>;
  layersNow: () => readonly StoreLayer[];
  /** The schema version the paths a lock names are in, stamped on the record. */
  version: number;
  migrations: readonly PrefsMigration[];
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `lock` and `unlock`. */
export interface StoreLocks {
  lock(paths: string | readonly string[], write: { layer: string }): void;
  unlock(paths: string | readonly string[], write: { layer: string }): void;
}

const listOf = (paths: string | readonly string[]): readonly string[] => (typeof paths === 'string' ? [paths] : paths);
const warn = (text: string): void => console.warn(`[prefs] ${text}`);

export function storeLocks({ leaves, layersNow, version, migrations, warnIfClosed }: StoreLocksSource): StoreLocks {
  /** The layer called `name`, where it can lock. */
  const lockerCalled = (name: string, does: string): StoreLayer | undefined => {
    const layers = layersNow();
    const layer = layers.find((each) => each.name === name);
    const refusal = !layer ? `is no layer of the store (${layers.map((each) => each.name).join(', ')})`
      : !layer.canLock ? 'was not opened with `canLock`'
        : layer.isEmpty ? 'has no storage'
          : layer.readOnly ? 'is only read' : undefined;
    if (refusal !== undefined) {
      warn(`"${name}" ${refusal}; ignoring the ${does}`);
      return undefined;
    }
    return layer;
  };
  const store = ({ cache }: StoreLayer, locks: readonly string[], unlocked: readonly string[] = []): void => {
    if (!cache.writable) storeLateLocks(cache, locks, unlocked, version, migrations);
    else if (locks.length === 0) cache.delete(LOCKS_RECORD);
    else cache.set(LOCKS_RECORD, stampRecord(locks, version));
  };

  return {
    lock: (paths, { layer: name }) => {
      warnIfClosed(undefined);
      const layer = lockerCalled(name, 'lock');
      if (!layer) return;
      const had = locksIn(layer.cache);
      const added = new Set(listOf(paths).filter((path) => {
        if (leavesUnder(leaves.keys(), path).some((each) => mayHold(leaves.get(each), name))) return !had.includes(path);
        warn(`there is no leaf at or under "${path}" that the layer "${name}" may hold; ignoring the lock`);
        return false;
      }));
      if (added.size > 0) store(layer, [...new Set(had), ...added]);
    },
    unlock: (paths, { layer: name }) => {
      warnIfClosed(undefined);
      const layer = lockerCalled(name, 'unlock');
      if (!layer) return;
      const had = locksIn(layer.cache);
      const given = listOf(paths);
      const left = [...new Set(had)].filter((path) => !given.includes(path));
      // One not read yet may turn out to hold a lock on them.
      if (!layer.cache.writable || had.some((path) => given.includes(path))) store(layer, left, given);
      for (const path of given) {
        const over = left.find((lock) => isLockedBy([lock], path));
        if (over !== undefined) warn(`"${path}" stays locked by the layer "${name}", which locks ${over === '' ? 'every leaf' : `"${over}"`}`);
      }
    },
  };
}
