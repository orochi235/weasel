// Replacing one of a store's layers while it is open, and what then waits on
// the layers a store has: reading them, and sending what was written to them,
// those it has left behind included.

import { createKeyedEmitter } from '@weasel-js/registry';
import { emptyLayer, isFixedSource, type LayerCache, type LayerState, type PrefCacheLayers, type PrefLayerSource, type StoreCache } from './layers';
import type { OpenedLayers } from './layeredSource';
import type { Snapshot, Snapshots } from './snapshot';

/** What replacing a store's layers is made over. */
export interface LayerReplacingSource {
  opened: OpenedLayers;
  open: PrefCacheLayers['open'];
  snapshots: Snapshots;
  /** Tell subscribers of the leaves at `paths`, maybe none: what `Snapshots.replaced` answered. `before` is what the store
   *  held until then. */
  tell: (paths: readonly string[], before: Snapshot) => void;
  isClosed: () => boolean;
}

/** A store's `setLayer`, and its promises over whichever layers it has. */
export interface LayerReplacing extends Pick<StoreCache, 'read' | 'whenRead' | 'flush' | 'close'> {
  setLayer(name: string, source: PrefLayerSource | undefined): void;
  beforeSetLayer(heard: () => void): () => void;
  endReads(detached: StoreCache): void;
}

const isSameSource = (a: PrefLayerSource | undefined, b: PrefLayerSource): boolean =>
  a !== undefined && 'storage' in a && 'storage' in b && a.storage !== undefined && a.storage === b.storage && (a.prefix ?? '') === (b.prefix ?? '') && isFixedSource(a) === isFixedSource(b);

export function layerReplacing({ opened, open, snapshots, tell, isClosed }: LayerReplacingSource): LayerReplacing {
  /** The caches of replaced layers, each until it has nothing left to send. */
  const left = new Set<{ cache: LayerCache }>();
  /** Whether one of them was left with a write that will never land. */
  let isLost = false;
  /** What waits on layers that may be replaced before it is done. */
  const askedAgain = createKeyedEmitter<undefined>();
  const replacing = createKeyedEmitter<undefined>();
  const waiting = new Set<(detached: StoreCache) => void>();
  let replaced = 0;

  const leave = ({ cache, stop }: LayerState): void => {
    // An emptied layer was sent nothing.
    if (!stop) return;
    const leaving = { cache };
    left.add(leaving);
    stop(() => void cache.flush().then((landed) => {
      isLost ||= !landed;
      left.delete(leaving);
    }));
  };
  const allLanded = async (answers: Promise<boolean>[]): Promise<boolean> => (await Promise.all(answers)).every(Boolean) && !isLost;

  /** What `ask` answers of the layers there are by the time it does: it is asked again whenever one is replaced. */
  const ofLayersNow = <T>(ask: (cache: StoreCache) => Promise<T>): Promise<T> => new Promise((resolve, reject) => {
    const finish = (): void => {
      stop();
      waiting.delete(onClose);
    };
    const onClose = (detached: StoreCache): void => {
      finish();
      resolve(ask(detached));
    };
    const again = (): void => {
      const at = replaced;
      ask(opened.storedNow()).then((answer) => {
        if (at !== replaced || !waiting.has(onClose)) return;
        finish();
        resolve(answer);
      }, (error: unknown) => {
        if (at !== replaced || !waiting.has(onClose)) return;
        finish();
        reject(error);
      });
    };
    const stop = open ? askedAgain.subscribe(undefined, again) : () => {};
    waiting.add(onClose);
    again();
  });

  /** Why the layer called `name` can't be replaced. */
  const refusalOf = (name: string): string | undefined => {
    if (isClosed()) return 'the store is closed';
    if (!open) return 'the store was not opened by `openPrefs`, `openPrefsSync`, or `usePrefsStore`';
    if (opened.layers.every((layer) => layer.name !== name)) return `the store has no layer of that name (${opened.layers.map((layer) => layer.name).join(', ')})`;
    return undefined;
  };

  return {
    beforeSetLayer: (heard) => isClosed() ? () => {} : replacing.subscribe(undefined, heard),
    endReads: (detached) => {
      replacing.clear(undefined);
      for (const end of waiting) end(detached);
    },
    setLayer: (name, source) => {
      const refusal = refusalOf(name);
      if (refusal !== undefined) {
        console.warn(`[prefs] ignoring a new source for the layer "${name}": ${refusal}`);
        return;
      }
      const index = opened.layers.findIndex((layer) => layer.name === name);
      const isKept = (): boolean => {
        const { source: has, isEmpty } = opened.stored[index]!;
        return source ? isSameSource(has, source) : isEmpty;
      };
      if (isKept()) return;
      replacing.emit(undefined);
      // Whoever heard may have closed the store, or replaced the layer itself.
      if (isClosed() || isKept()) return;
      const was = opened.stored[index]!;
      // Nothing may have been read yet, and what the new source changes is told by comparing with this.
      const before = snapshots.current();
      const next: LayerState = source ? { ...open!(name, source), readOnly: isFixedSource(source), isEmpty: false, source } : emptyLayer();
      const putBack = opened.replace(index, next);
      let changed: string[] | undefined;
      try {
        // What a hold reads stays until it ends, which tells of this too.
        changed = opened.isHeld() ? undefined : snapshots.replaced(index);
      } catch (error) {
        putBack();
        next.stop?.();
        throw error;
      }
      leave(was);
      replaced++;
      askedAgain.emit(undefined);
      if (changed) tell(changed, before);
    },
    read: () => ofLayersNow((cache) => cache.read()),
    whenRead: () => ofLayersNow((cache) => cache.whenRead()),
    flush: () => allLanded([opened.storedNow().flush(), ...[...left].map(({ cache }) => cache.flush())]),
    close: () => {
      const closing = [opened.storedNow().close(), ...[...left].map(({ cache }) => cache.close())];
      for (const { stop } of opened.stored) stop?.();
      return allLanded(closing);
    },
  };
}
