import { useLayoutEffect } from 'react';
import { asNodeId, type NodeId } from 'core/scene/types';
import type { SelectionStore } from './selectionContract';

const seeded = new WeakSet<SelectionStore>();

/** @internal Seed a shared store once, in commit order across its consumers. */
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
