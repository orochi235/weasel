import type { NodeId } from '@weasel-js/routing';

/**
 * Thrown by a scene edit — `batch`, `untracked`, or a bare scene call such
 * as `add`, `move`, or a `setPose` that runs the layout pass —
 * whose arrivals the scene's arrival handler refused, or whose layout would
 * move a locked node. The edit has already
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
  /** The locked node a layout would have moved, when that is what refused the edit. */
  readonly locked: NodeId | undefined;

  constructor(arrivals: ReadonlyMap<NodeId, readonly NodeId[]>, containers: Iterable<NodeId> = arrivals.keys(), locked?: NodeId) {
    const all = [...new Set([...arrivals.keys(), ...containers])];
    const where = all.map((id) => `"${id}"`).join(', ');
    super(locked !== undefined ? `Scene: laying out ${where} would move "${locked}", which is locked: it, a group holding it, or its layer`
      : arrivals.size > 0 ? `Scene: ${where} refused the nodes joining it` : `Scene: ${where} refused the edit's changes to it`);
    this.name = 'SceneArrivalRefused';
    this.arrivals = arrivals;
    this.containers = all;
    this.locked = locked;
  }
}
