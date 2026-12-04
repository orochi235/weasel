import { createEmitter } from '@weasel-js/registry';
import { markPoseEdited } from './composeFrame';
import { dropPoseKeyedMemoSlots } from './nodeMemo';
import { shownCopyOf } from './nodeAsShown';
import { createPoseHold } from './poseHold';
import { foldPlies } from './posePlies';
import { createPlyStacks, plyPath, type CarriedPath } from './plyStacks';
import type { NodeId, PoseOverride, PoseOverrides } from './types';

/**
 * Build a {@link PoseOverrides} map.
 *
 * `getNode` resolves an id to the node object the painter memo is keyed on.
 * `onInvalidate` lets the scene invalidate derived nodes from the same
 * chokepoint.
 *
 * What `read` answers is folded from the node's plies by `foldPlies`, its
 * path by `plyPath`; a node holding no entry is never probed.
 */
export function createPoseOverrides<TPose, TData = unknown>(
  getNode: (id: NodeId) => { data?: unknown } | undefined,
  onInvalidate?: (id: NodeId) => void,
): PoseOverrides<TPose, TData> {
  return createSceneOverrides(getNode, onInvalidate, (emit) => emit());
}

/**
 * {@link createPoseOverrides}, telling its listeners of a change through
 * `whenSettled`: the scene holds the notice until an edit that made it has
 * landed whole, so nothing reads the scene half edited.
 */
export function createSceneOverrides<TPose, TData = unknown>(
  getNode: (id: NodeId) => { data?: unknown } | undefined,
  onInvalidate: ((id: NodeId) => void) | undefined,
  whenSettled: (emit: () => void) => void,
): PoseOverrides<TPose, TData> {
  type Entry = PoseOverride<TPose, TData>;
  const stacks = createPlyStacks<Entry>();
  const { plies } = stacks;
  const fold = foldPlies(plies);
  const listeners = createEmitter();
  let generation = 0;

  /** Per node: the object `read` folds into and returns, the generation it
   *  was last folded at, and the last path it carried. */
  const reads = new Map<NodeId, { out: Entry; at: number; carried?: CarriedPath }>();

  function invalidate(id: NodeId): void {
    // An entry's pose may have been changed in place, and world poses fold it by reference.
    for (const entry of plies.get(id) ?? []) markPoseEdited(entry.pose);
    const node = getNode(id);
    if (node) {
      dropPoseKeyedMemoSlots(node);
      // A painter handed the node as it shows memoized against that copy.
      const shown = shownCopyOf(node);
      if (shown) dropPoseKeyedMemoSlots(shown);
    }
    onInvalidate?.(id);
  }

  function published(): void {
    generation++;
    fold.publish(stacks.depth());
    whenSettled(listeners.emit);
  }

  function forget(id: NodeId): void {
    reads.delete(id);
    fold.drop(id);
  }

  function claim(id: NodeId, entry: Entry): void {
    stacks.claim(id, entry);
    invalidate(id);
  }

  function release(id: NodeId, entry: Entry | undefined): boolean {
    if (!(entry === undefined ? stacks.drop(id) : stacks.release(id, entry))) return false;
    if (!plies.has(id)) forget(id);
    invalidate(id);
    return true;
  }

  const table: PoseOverrides<TPose, TData> = {
    set(id, entry) {
      claim(id, entry);
      published();
    },
    get(id) {
      return plies.get(id)?.at(-1);
    },
    read(id) {
      const stack = plies.get(id);
      if (stack === undefined) return undefined;
      let held = reads.get(id);
      if (held === undefined) {
        held = { out: {}, at: -1 };
        reads.set(id, held);
      }
      if (held.at !== generation) {
        fold.probe(id, held.out);
        held.out.path = plyPath(stack, held.out.pose, held);
        held.at = generation;
      }
      return held.out;
    },
    has(id, entry) {
      const stack = plies.get(id);
      return stack !== undefined && (entry === undefined || stack.includes(entry));
    },
    ids() {
      return [...plies.keys()];
    },
    clear(id, entry) {
      if (release(id, entry)) published();
    },
    clearAll() {
      if (plies.size === 0) return;
      for (const id of plies.keys()) {
        forget(id);
        invalidate(id);
      }
      stacks.dropAll();
      published();
    },
    commit() {
      for (const id of plies.keys()) invalidate(id);
      published();
    },
    subscribe: listeners.subscribe,
    getGeneration() {
      return generation;
    },
    // A hold's frame claims and releases without a notice each, and its `commit` gives the one.
    hold: () => createPoseHold(
      { set: claim, clear: (id, entry) => { release(id, entry); }, has: table.has, ids: table.ids, commit: table.commit },
      (id) => plies.get(id),
    ),
  };
  return table;
}
