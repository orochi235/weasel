import { useLayoutEffect } from 'react';
import { asNodeId } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { SelectionStore } from './selectionContract';

const seeded = new WeakSet<SelectionStore>();

/**
 * Seed a selection store with `initial` once, however many hooks and canvases share it: the first to commit with
 * ids to give seeds it. A store already holding a selection keeps it, and one cleared later stays cleared.
 * `snapshot` is the selection the caller rendered with.
 */
export function useSeedSelection(
  store: SelectionStore | undefined,
  initial: readonly string[] | undefined,
  snapshot: readonly NodeId[],
): void {
  useLayoutEffect(() => {
    if (!store || seeded.has(store)) return;
    if (snapshot.length > 0 || store.getSelection().length > 0) seeded.add(store);
    else if (initial?.length) {
      seeded.add(store);
      store.setSelection(initial.map(asNodeId));
    }
  }, [store, initial, snapshot]);
}
