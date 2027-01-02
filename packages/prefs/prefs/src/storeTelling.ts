// What a store tells its subscribers: the leaves a change to its records, or
// to the parents of its selectors' options, reaches.

import { createChangeBatch, createKeyedEmitter } from '@weasel-js/registry';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { RecordChange } from '@weasel-js/storage';
import { createHeardLeaves, type HeardLeaves } from './heardLeaves';
import type { LayerSnapshots, OpenedLayers } from './layeredSource';
import { createReplacedNotices } from './replacedNotices';
import { reachSplit, type RecordSnapshots, type Snapshot } from './snapshot';

/** One leaf changing, as a store subscriber hears it: the value readers now
 *  see, and whether this store or another writer made the change. */
export interface PrefChange {
  path: string;
  value: unknown;
  origin: 'local' | 'remote';
}

/** What tells a store's subscribers of changed leaves, at once or at the end of a batch, each at the value
 *  `current` has then. A notice raised while another is being told waits until every subscriber has heard that one. When
 *  none is left, whatever `heard` says a subscriber is behind on is told of again. Once closed it tells no one. */
function createTeller(current: () => Snapshot, heard: HeardLeaves) {
  const told = createKeyedEmitter<undefined, [PrefChange[]]>();
  let closed = false;
  let untold = new Map<string, PrefChange['origin']>();
  const waiting: (typeof untold)[] = [];
  let telling = false;
  const late = (): typeof untold | undefined => {
    const paths = closed ? [] : heard.late();
    return paths.length > 0 ? new Map(paths.map((path) => [path, 'local'])) : undefined;
  };
  const changes = createChangeBatch(() => {
    waiting.push(untold);
    untold = new Map();
    if (telling) return;
    telling = true;
    try {
      for (let next = waiting.shift(); next && !closed; next = waiting.shift() ?? late()) {
        const { byPath } = current();
        heard.told([...next.keys()]);
        told.emit(undefined, [...next].map(([path, origin]): PrefChange => ({ path, value: byPath.get(path), origin })));
      }
    } finally {
      telling = false;
    }
    // `waiting` keeps them in order, each a notice of its own.
  }, { nested: true });
  const changed = (origins: ReadonlyMap<string, PrefChange['origin']>): void => {
    for (const [path, origin] of origins) untold.set(path, origin);
    changes.changed();
  };
  return {
    changed,
    /** Tell of what subscribers are behind on, where no notice is on its way after which that is done. */
    catchUp(): void {
      const paths = telling || untold.size > 0 ? undefined : late();
      if (paths) changed(paths);
    },
    batch: changes.batch,
    subscribe(listener: (changes: PrefChange[]) => void): () => void {
      if (closed) return () => {};
      heard.joined();
      return told.subscribe(undefined, listener);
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
  /** Tell, or have a batch running tell, of the leaves at `paths`, maybe none, for a layer replaced in a store that held
   *  `before`. A notice raised before then and still to come does not tell of them again. */
  tellReplaced(paths: readonly string[], before: Snapshot): void;
  /** Hear no more changes and tell no one. */
  close(): void;
  stopParents(): void;
}

/** Tells of each change `layers` report to a leaf `holds` says the store has, and of each one `subscribeParents`
 *  reports, as `snapshots` read it; and of a change to its locks where `canLock`. */
export function createStoreTelling(
  layers: Pick<OpenedLayers, 'subscribe' | 'isAwaited' | 'layers'>, holds: (path: string) => boolean, snapshots: RecordSnapshots | LayerSnapshots,
  subscribeParents: (changed: () => void) => () => void, canLock: boolean,
): StoreTelling {
  // A store of one layer may not have been read yet, and is not read for this.
  const heard = createHeardLeaves(snapshots.current, layers.isAwaited, 'told' in snapshots ? snapshots.current() : undefined);
  const toldOf = (changes: readonly RecordChange[], layer: number): Map<string, PrefChange['origin']> => {
    if ('told' in snapshots) return snapshots.told(changes, layer);
    const { before, now } = snapshots.advance();
    heard.began(before);
    const told = new Map(changes.filter((c) => holds(c.name)).map((c) => [c.name, c.origin]));
    reachSplit(told, before, now);
    return told;
  };
  const telling = createTeller(snapshots.current, heard);
  const early = createReplacedNotices(() => layers.layers.map(({ cache }) => cache), snapshots.current);
  const tell = (told: ReadonlyMap<string, PrefChange['origin']>): void => {
    early.told(told.keys());
    telling.changed(told);
  };
  const tellLocal = (paths: readonly string[]): void => tell(new Map(paths.map((path) => [path, 'local'])));
  // The app's own code, which may throw: before the cache, so a store that fails to open leaves nothing on it.
  const stopParents = subscribeParents(() => tellLocal(snapshots.reread()));
  const stopCache = layers.subscribe((changes, layer) => {
    const records = changes.filter((c) => c.name !== VERSION_RECORD && (c.name !== LOCKS_RECORD || canLock));
    if (records.length > 0) tell(early.putRight(toldOf(records, layer), records, layers.layers[layer]!.cache));
    else telling.catchUp();
  });
  return {
    batch: telling.batch,
    subscribe: telling.subscribe,
    tellReplaced: (paths, before) => {
      early.replaced(paths, before);
      tellLocal(paths);
    },
    close: () => {
      stopCache();
      telling.close();
    },
    stopParents,
  };
}
