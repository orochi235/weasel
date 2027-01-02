/** Where a bare adapter's node is drawn, when the adapter composes poses but cannot say so itself. */
import { composeWorldPose, type PoseAdapter } from 'core/scene/posing/composeFrame';
import { definesFrame } from 'core/scene/posing/effectivePose';
import type { DerivingAdapter } from '../nodeDraw/adapterDerivedPath';

/** What folding reads of an adapter: its tree, and how it composes. */
export interface ComposingAdapter<TPose> {
  getNode(id: string): unknown;
  getPose(id: string): TPose;
  getChildren(parentId: string | null): readonly string[];
  getParent?(id: string): string | null;
  composePose?(parent: TPose, child: TPose): TPose;
  childFrame?(id: string, world: TPose, child?: string): TPose;
}

/**
 * `id`'s parent: `getParent` where the adapter has it, else the node's `parent` field, else
 * where `getChildren` lists it, which is all the paint walk reads. That index is checked
 * against `getChildren` on every answer and rebuilt when the tree moved.
 */
export function createAdapterParentLookup(adapter: ComposingAdapter<unknown>): (id: string) => string | null {
  if (typeof adapter.getParent === 'function') return (id) => adapter.getParent!(id);
  let index = new Map<string, string | null>();
  const rebuild = (): void => {
    index = new Map();
    const stack: (string | null)[] = [null];
    while (stack.length > 0) {
      const parent = stack.pop()!;
      for (const child of adapter.getChildren(parent)) {
        if (index.has(child)) continue;
        index.set(child, parent);
        stack.push(child);
      }
    }
  };
  return (id) => {
    const field = (adapter.getNode(id) as { parent?: string | null } | null | undefined)?.parent;
    if (field !== undefined) return field;
    const known = index.get(id);
    if (known !== undefined && adapter.getChildren(known).includes(id)) return known;
    rebuild();
    return index.get(id) ?? null;
  };
}

/** What deriving reads of `adapter` with `getPose` as each node's local pose: a composing
 *  adapter's poses folded up the parent chain as the paint walk folds them. */
export function composedReads<TPose>(
  adapter: ComposingAdapter<TPose>,
  getPose: (id: string) => TPose,
): DerivingAdapter<TPose> {
  const reads = {
    getNode: (id: string) => adapter.getNode(id),
    getPose,
    getChildren: (id: string | null) => adapter.getChildren(id),
  };
  const compose = adapter.composePose?.bind(adapter);
  if (compose === undefined) return reads;
  const frames: PoseAdapter<TPose> = {
    getPose,
    getParent: createAdapterParentLookup(adapter),
    definesFrame: (id) => {
      const obj = adapter.getNode(id);
      return obj == null || definesFrame(obj as never);
    },
    ...(adapter.childFrame ? { childFrame: adapter.childFrame.bind(adapter) } : {}),
  };
  return { ...reads, getWorldPose: (id) => composeWorldPose(frames, id, compose) };
}
