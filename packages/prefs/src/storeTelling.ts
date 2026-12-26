// What a store tells its subscribers: the leaves a change to its records, or
// to the parents of its selectors' options, reaches.

import { createChangeBatch, createKeyedEmitter } from '@weasel-js/registry';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { RecordChange } from '@weasel-js/storage';
import type { OpenedLayers } from './layeredSource';
import type { LayerSnapshots } from './layeredSource';
import { reachSplit, type RecordSnapshots } from './snapshot';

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
  /** Tell, or have a batch running tell, that something this store did changed the current value of the leaves at `paths`,
   *  which may be none. */
  tell(paths: readonly string[]): void;
  /** Hear no more changes and tell no one. */
  close(): void;
}

/** Tells of each change `layers` report to a leaf `holds` says the store has, and of each one `subscribeParents`
 *  reports, as `snapshots` read it; and of a change to its locks where `canLock`. */
export function createStoreTelling(
  layers: Pick<OpenedLayers, 'subscribe'>, holds: (path: string) => boolean, snapshots: RecordSnapshots | LayerSnapshots,
  subscribeParents: (changed: () => void) => () => void, canLock: boolean,
): StoreTelling {
  const toldOf = (changes: readonly RecordChange[], layer: number): Map<string, PrefChange['origin']> => {
    if ('told' in snapshots) return snapshots.told(changes, layer);
    const { before, now } = snapshots.advance();
    const told = new Map(changes.filter((c) => holds(c.name)).map((c) => [c.name, c.origin]));
    reachSplit(told, before, now);
    return told;
  };
  const telling = createTeller((path) => snapshots.current().byPath.get(path));
  // The app's own code, which may throw: before the cache, so a store that fails to open leaves nothing on it.
  const tell = (paths: readonly string[]): void => telling.changed(new Map(paths.map((path) => [path, 'local'])));
  const stopParents = subscribeParents(() => tell(snapshots.reread()));
  const stopCache = layers.subscribe((changes, layer) => {
    const records = changes.filter((c) => c.name !== VERSION_RECORD && (c.name !== LOCKS_RECORD || canLock));
    if (records.length > 0) telling.changed(toldOf(records, layer));
  });
  return {
    batch: telling.batch,
    subscribe: telling.subscribe,
    tell,
    close: () => {
      stopCache();
      stopParents();
      telling.close();
    },
  };
}
