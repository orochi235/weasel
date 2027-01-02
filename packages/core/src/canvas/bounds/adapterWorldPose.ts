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
 * `id`'s parent: `getParent` where the adapter has it, else where `getChildren` lists it.
 * The node's `parent` field and the index are hints checked against the current tree.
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
    if (field !== undefined && adapter.getChildren(field).includes(id)) return field;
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
  const childFrame = adapter.childFrame?.bind(adapter);
  const frames: PoseAdapter<TPose> = {
    getPose,
    getParent: createAdapterParentLookup(adapter),
    definesFrame: (id) => {
      const obj = adapter.getNode(id);
      return obj == null || definesFrame(obj as never);
    },
    childFrame: childFrame && ((id, world, child) => {
      const node = child === undefined ? undefined : adapter.getNode(child) as { scrollWithParent?: boolean } | null | undefined;
      return node?.scrollWithParent === false ? world : childFrame(id, world, child);
    }),
  };
  return { ...reads, getWorldPose: (id) => composeWorldPose(frames, id, compose) };
}
