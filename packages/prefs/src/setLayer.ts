// Replacing one of a store's layers while it is open, and what then waits on
// the layers a store has: reading them, and sending what was written to them,
// those it has left behind included.

import { createEmitter, createKeyedEmitter, type Emitter } from '@weasel-js/registry';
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

function followRead<T>(promise: Promise<T>, wait: { hear?: (result: T) => void; fail?: (error: unknown) => void }): void {
  void promise.then((result) => wait.hear?.(result), (error: unknown) => wait.fail?.(error));
}

interface LayersWaitedFor {
  stored: OpenedLayers['stored'];
  afterReplace: Emitter['subscribe'];
  /** Hear the store close, with the detached cache it reads from then on. */
  onEnd: Emitter<[detached: StoreCache]>['subscribe'];
  isClosed: () => boolean;
}

/** What `answer` makes of what `ask` answers of each layer there is by the time all have: one replaced is waited for no
 *  more, and the one in its place is. Once the store closes, what `ask` answers of its detached cache. */
function waitForLayers<T>(
  { stored, afterReplace, onEnd, isClosed }: LayersWaitedFor, ask: (cache: StoreCache) => Promise<T>, answer: (results: T[]) => T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    type Wait = { done: false; hear?: (result: T) => void; fail?: (error: unknown) => void } | { done: true; result: T };
    const pending = new Map<LayerCache, Wait>();
    const forget = (wait: Wait): void => {
      if (!wait.done) {
        delete wait.hear;
        delete wait.fail;
      }
    };
    const finish = (): void => {
      stop();
      stopEnd();
      for (const wait of pending.values()) forget(wait);
      pending.clear();
    };
    const settle = (): void => {
      const results: T[] = [];
      for (const wait of pending.values()) {
        if (!wait.done) return;
        results.push(wait.result);
      }
      finish();
      resolve(answer(results));
    };
    let generation = 0;
    const again = (): void => {
      if (isClosed()) return;
      const current = ++generation;
      const caches = new Set(stored.map(({ cache }) => cache));
      for (const [cache, wait] of pending) {
        if (caches.has(cache)) continue;
        forget(wait);
        pending.delete(cache);
      }
      for (const cache of caches) {
        if (pending.has(cache)) continue;
        const wait: Extract<Wait, { done: false }> = {
          done: false,
          hear: (result) => {
            forget(wait);
            pending.set(cache, { done: true, result });
            settle();
          },
          fail: (error) => {
            finish();
            reject(error);
          },
        };
        pending.set(cache, wait);
        followRead(ask(cache), wait);
        if (isClosed() || current !== generation) return;
      }
      settle();
    };
    const stop = afterReplace(again);
    const stopEnd = onEnd((detached) => {
      finish();
      resolve(ask(detached));
    });
    again();
  });
}

export function layerReplacing({ opened, open, snapshots, tell, isClosed }: LayerReplacingSource): LayerReplacing {
  /** The caches of replaced layers, each until it has nothing left to send. */
  const left = new Set<{ cache: LayerCache }>();
  /** Whether one of them was left with a write that will never land. */
  let isLost = false;
  /** What waits on layers that may be replaced before it is done. */
  const askedAgain = createEmitter();
  const replacing = createKeyedEmitter<undefined>();
  const ended = createEmitter<[detached: StoreCache]>();
  let notifying = false;
  const waiting: LayersWaitedFor = { stored: opened.stored, afterReplace: askedAgain.subscribe, onEnd: ended.subscribe, isClosed };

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
      ended.emit(detached);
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
      if (!notifying) {
        notifying = true;
        try {
          replacing.emit(undefined);
        } finally {
          notifying = false;
        }
      }
      // Whoever heard may have closed the store, or replaced the layer itself.
      if (isClosed() || isKept()) return;
      const was = opened.stored[index]!;
      // Nothing may have been read yet, and what the new source changes is told by comparing with this.
      const before = snapshots.current();
      const next: LayerState = source ? { ...open!(name, source), readOnly: isFixedSource(source), isEmpty: false, source } : emptyLayer();
      if (isClosed()) {
        next.stop?.();
        return;
      }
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
      if (isClosed()) {
        putBack();
        next.stop?.();
        was.stop?.();
        return;
      }
      leave(was);
      askedAgain.emit();
      if (changed) tell(changed, before);
    },
    read: () => waitForLayers(waiting, (cache) => cache.read(), (results) => results.every(Boolean)),
    whenRead: () => waitForLayers(waiting, (cache) => cache.whenRead(), () => undefined),
    flush: () => allLanded([opened.storedNow().flush(), ...[...left].map(({ cache }) => cache.flush())]),
    close: () => {
      const closing = [opened.storedNow().close(), ...[...left].map(({ cache }) => cache.close())];
      for (const { stop } of opened.stored) stop?.();
      return allLanded(closing);
    },
  };
}
