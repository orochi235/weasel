// What a store tells its subscribers: the leaves a change to its records, or
// to the parents of its selectors' options, reaches.

import { createChangeBatch, createKeyedEmitter } from '@weasel-js/registry';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { RecordChange } from '@weasel-js/storage';
import { isApart } from './layerNotices';
import type { LayerSnapshots, OpenedLayers } from './layeredSource';
import { reachSplit, type RecordSnapshots, type Snapshot } from './snapshot';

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
  /** Tell, or have a batch running tell, of the leaves at `paths`, maybe none, that replacing a layer changed. A notice still
   *  to come of a write this told of already does not tell of it again. */
  tellReplaced(paths: readonly string[]): void;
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
  const tell = (paths: readonly string[]): void => telling.changed(new Map(paths.map((path) => [path, 'local'])));
  /** Each leaf a replacement told of, as all of it was then, until a notice tells of it. */
  const toldBy = new Map<string, Snapshot>();
  const forgetTold = (told: Map<string, PrefChange['origin']>): Map<string, PrefChange['origin']> => {
    if (toldBy.size === 0) return told;
    const now = snapshots.current();
    for (const path of [...told.keys()]) {
      const then = toldBy.get(path);
      if (then && !isApart(then, now, path)) told.delete(path);
      else toldBy.delete(path);
    }
    return told;
  };
  // The app's own code, which may throw: before the cache, so a store that fails to open leaves nothing on it.
  const stopParents = subscribeParents(() => tell(snapshots.reread()));
  const stopCache = layers.subscribe((changes, layer) => {
    const records = changes.filter((c) => c.name !== VERSION_RECORD && (c.name !== LOCKS_RECORD || canLock));
    if (records.length > 0) telling.changed(forgetTold(toldOf(records, layer)));
  });
  return {
    batch: telling.batch,
    subscribe: telling.subscribe,
    tellReplaced: (paths) => {
      const now = snapshots.current();
      for (const path of paths) toldBy.set(path, now);
      tell(paths);
    },
    close: () => {
      stopCache();
      stopParents();
      telling.close();
    },
  };
}
