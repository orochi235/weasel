import type { NodeId } from './types';

/**
 * Thrown by a scene edit — `batch`, `untracked`, or a bare `add` / `move` —
 * whose arrivals the scene's arrival handler refused. The edit has already
 * been reverted when this reaches the caller. An op-driven edit
 * (`applyBatch`, `history.applyOps`, a journal's `applyBatch`) is reverted
 * the same way but does not throw: nothing lands, as with a drop onto a
 * container that takes none.
 */
export class SceneArrivalRefused extends Error {
  /** The nodes refused, by the container they were joining. Empty when the
   *  edit brought no node in, and only removed, reordered, or resized. */
  readonly arrivals: ReadonlyMap<NodeId, readonly NodeId[]>;
  /** Every container the refused edit changed: those in `arrivals`, and those
   *  a child left, reordered within, or that changed size. */
  readonly containers: readonly NodeId[];

  constructor(arrivals: ReadonlyMap<NodeId, readonly NodeId[]>, containers: Iterable<NodeId> = arrivals.keys()) {
    const all = [...new Set([...arrivals.keys(), ...containers])];
    const where = all.map((id) => `"${id}"`).join(', ');
    super(arrivals.size > 0 ? `Scene: ${where} refused the nodes joining it` : `Scene: ${where} refused the edit's changes to it`);
    this.name = 'SceneArrivalRefused';
    this.arrivals = arrivals;
    this.containers = all;
  }
}
