// Locking leaves against every layer of a store but one, and taking that back.

import { LOCKS_RECORD, type PrefLeaf } from '@weasel-js/prefs-schema';
import { EDIT_FILE_LOCKS, type FileLockEdits } from './lockChanges';
import { settleLateLocks, storeLateLocks } from './lateLocks';
import { isLockedBy, leavesUnder, locksIn, mayHold, type StoreLayer } from './layers';
import { stampRecord } from './stamp';

/** What a store's locks are made over. */
export interface StoreLocksSource {
  leaves: ReadonlyMap<string, PrefLeaf>;
  layersNow: () => readonly StoreLayer[];
  /** The schema version the paths a lock names are in, stamped on the record. */
  version: number;
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `lock` and `unlock`. */
export interface StoreLocks {
  lock(paths: string | readonly string[], write: { layer: string }): void;
  unlock(paths: string | readonly string[], write: { layer: string }): void;
}

const listOf = (paths: string | readonly string[]): readonly string[] => (typeof paths === 'string' ? [paths] : paths);
const warn = (text: string): void => console.warn(`[prefs] ${text}`);

export function storeLocks({ leaves, layersNow, version, warnIfClosed }: StoreLocksSource): StoreLocks {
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
    // Read a moment ago: a subscriber told of that may be what asks.
    if (layer!.cache.writable) settleLateLocks(layer!.cache, version);
    return layer;
  };
  const mayLockPath = (name: string, path: string): boolean => {
    const leaf = leaves.get(path);
    return leaf ? mayHold(leaf, name) : leavesUnder(leaves.keys(), path).some((each) => mayHold(leaves.get(each), name));
  };
  const editFile = ({ cache }: StoreLayer, paths: readonly string[], isLocked: boolean): boolean => {
    const edit = (cache as FileLockEdits)[EDIT_FILE_LOCKS];
    if (!edit) return false;
    if (paths.length > 0) edit(paths, isLocked);
    return true;
  };
  const store = ({ cache }: StoreLayer, locks: readonly string[], unlocked: readonly string[] = []): void => {
    if (!cache.writable) storeLateLocks(cache, locks, unlocked, version);
    else if (locks.length === 0) cache.delete(LOCKS_RECORD);
    else cache.set(LOCKS_RECORD, stampRecord(locks, version));
  };

  return {
    lock: (paths, { layer: name }) => {
      warnIfClosed(undefined);
      const layer = lockerCalled(name, 'lock');
      if (!layer) return;
      const had = locksIn(layer.cache);
      const eligible = listOf(paths).filter((path) => {
        if (mayLockPath(name, path)) return true;
        warn(`there is no leaf at or under "${path}" that the layer "${name}" may hold; ignoring the lock`);
        return false;
      });
      if (editFile(layer, eligible, true)) return;
      if (eligible.some((path) => !had.includes(path))) store(layer, [...new Set([...had, ...eligible])]);
    },
    unlock: (paths, { layer: name }) => {
      warnIfClosed(undefined);
      const layer = lockerCalled(name, 'unlock');
      if (!layer) return;
      const had = locksIn(layer.cache);
      const given = listOf(paths);
      const left = [...new Set(had)].filter((path) => !given.includes(path));
      // One not read yet may turn out to hold a lock on them.
      if (!editFile(layer, given, false) && (!layer.cache.writable || had.some((path) => given.includes(path)))) store(layer, left, given);
      for (const path of given) {
        const over = left.find((lock) => isLockedBy([lock], path));
        if (over !== undefined && mayLockPath(name, path)) warn(`"${path}" stays locked by the layer "${name}", which locks ${over === '' ? 'every leaf' : `"${over}"`}`);
      }
    },
  };
}
