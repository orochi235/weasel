// What a store tells its subscribers: the leaves a change to its records, or
// to the parents of its selectors' options, reaches.

import { createChangeBatch, createKeyedEmitter } from '@weasel-js/registry';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { StoreCache } from './layers';
import type { LeafChange, Snapshot, Snapshots } from './snapshot';

/** One leaf changing, as a store subscriber hears it: the value readers now
 *  see, and whether this store or another writer made the change. */
export interface PrefChange {
  path: string;
  value: unknown;
  origin: 'local' | 'remote';
}

/** What tells a store's subscribers of changed leaves, at once or at the end of a batch, each at the value
 *  `valueOf` gives then. Once closed it tells no one. */
function createTeller(valueOf: (path: string) => unknown) {
  const told = createKeyedEmitter<undefined, [PrefChange[]]>();
  let closed = false;
  let untold = new Map<string, PrefChange['origin']>();
  const changes = createChangeBatch(() => {
    const paths = untold;
    untold = new Map();
    if (!closed) told.emit(undefined, [...paths].map(([path, origin]): PrefChange => ({ path, value: valueOf(path), origin })));
  });
  return {
    changed(origins: ReadonlyMap<string, PrefChange['origin']>): void {
      for (const [path, origin] of origins) untold.set(path, origin);
      changes.changed();
    },
    batch: changes.batch,
    subscribe(listener: (changes: PrefChange[]) => void): () => void {
      return closed ? () => {} : told.subscribe(undefined, listener);
    },
    close(): void {
      closed = true;
      told.clear(undefined);
    },
  };
}

/** What a store's subscribers hear through. */
export interface StoreTelling {
  /** Run `write`, telling of every change in it at once. */
  batch<T>(write: () => T): T;
  subscribe(listener: (changes: PrefChange[]) => void): () => void;
  /** Hear no more changes and tell no one. */
  close(): void;
}

/** Tells of each change `cache` reports to a leaf `holds` says the store has, and of each one `subscribeParents`
 *  reports, as `snapshots` read it. */
export function createStoreTelling(
  cache: Pick<StoreCache, 'subscribe'>, holds: (path: string) => boolean, { current, advance, reread, told }: Snapshots,
  subscribeParents: (changed: () => void) => () => void,
): StoreTelling {
  const telling = createTeller((path) => current().byPath.get(path));
  // The app's own code, which may throw: before the cache, so a store that fails to open leaves nothing on it.
  const stopParents = subscribeParents(() => telling.changed(new Map(reread().map((path) => [path, 'local']))));
  const stopCache = cache.subscribe((changes) => {
    // Which layer locks what is read only where there are several.
    const records = changes.filter((c) => c.name !== VERSION_RECORD && (c.name !== LOCKS_RECORD || told));
    if (records.length === 0) return;
    const { before, now } = advance();
    telling.changed(reachedOrigins(told ? told(records, before, now) : records.filter((c) => holds(c.name)), before, now));
  });
  return {
    batch: telling.batch,
    subscribe: telling.subscribe,
    close: () => {
      stopCache();
      stopParents();
      telling.close();
    },
  };
}

function reachedOrigins(
  changes: readonly LeafChange[],
  before: Snapshot,
  now: Snapshot,
): Map<string, PrefChange['origin']> {
  const origins = new Map(changes.map((c) => [c.name, c.origin]));
  // A selector holding a scope by another changes whatever it splits too, so follow each path a change reaches.
  const reach = (name: string, origin: PrefChange['origin']): void => {
    for (const path of [...(before.splitUnder.get(name) ?? []), ...(now.splitUnder.get(name) ?? [])]) {
      if (origins.has(path)) continue;
      origins.set(path, origin);
      reach(path, origin);
    }
  };
  for (const c of changes) reach(c.name, c.origin);
  return origins;
}
