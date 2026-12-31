import type { NodeId } from '@weasel-js/routing';

const PENDING_REMOVALS = new WeakMap<object, Map<NodeId, Set<() => void>>>();

/** Hold `cancel` as one of the removals pending for `id`. The release reports whether it still held the registration. */
export function registerRemoval(scene: object, id: NodeId, cancel: () => void): () => boolean {
  let removals = PENDING_REMOVALS.get(scene);
  if (!removals) {
    removals = new Map();
    PENDING_REMOVALS.set(scene, removals);
  }
  let held = removals.get(id);
  if (!held) {
    held = new Set();
    removals.set(id, held);
  }
  const stop = () => cancel();
  held.add(stop);
  return () => {
    if (!held.delete(stop)) return false;
    if (held.size === 0 && removals.get(id) === held) removals.delete(id);
    return true;
  };
}

/** Cancel the removals held at the join's write, once that write has succeeded. */
export function snapshotPendingRemovals(scene: object, ids: readonly NodeId[]): () => void {
  const removals = PENDING_REMOVALS.get(scene);
  const snapshots: Array<{ held: Set<() => void>; stops: Array<() => void> }> = [];
  for (const id of ids) {
    const held = removals?.get(id);
    if (held) snapshots.push({ held, stops: [...held] });
  }
  return () => {
    for (const { held, stops } of snapshots) {
      for (const stop of stops) {
        if (!held.has(stop)) continue;
        try {
          stop();
        } catch (err) {
          console.error('d3Bind.join: a pending removal could not be canceled', err);
        }
      }
    }
  };
}
