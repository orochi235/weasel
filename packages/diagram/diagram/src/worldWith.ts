/**
 * Where nodes draw once a set of poses is written: each node's stored pose,
 * or the one `frame` gives it, folded through every container's frame. A node
 * a moving container carries moves with it though `frame` does not name it,
 * and a node that derives its pose from others (a cluster's box from its
 * members) is derived from them where `frame` and `parents` put them.
 */
import {
  composeWorldPose, definesFrame, documentPose, type AnyScene, type PoseSource, type PosedNode,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

const NO_OVERRIDES = { read: () => undefined };

/** `sc` as `frame` and `parents` leave it, as a pose source a derivation reads: each node at its framed pose and
 *  under its framed parent, with no gesture's overrides. */
function framedView(
  sc: AnyScene,
  frame: ReadonlyMap<string, unknown>,
  parents: ReadonlyMap<string, string | null>,
): PoseSource<unknown> {
  const nodes = new Map<string, PosedNode<unknown> | undefined>();
  const get = (id: NodeId): PosedNode<unknown> | undefined => {
    if (nodes.has(id)) return nodes.get(id);
    const n = sc.get(id as never) as PosedNode<unknown> | undefined;
    const framed = n === undefined || (!frame.has(id) && !parents.has(id))
      ? n
      : { ...n, pose: frame.has(id) ? frame.get(id) : n.pose, parent: (parents.has(id) ? parents.get(id) : n.parent) as NodeId | null };
    nodes.set(id, framed);
    return framed;
  };
  const childrenOf = (id: NodeId): readonly NodeId[] => {
    if (parents.size === 0) return sc.childrenOf(id as never) as readonly NodeId[];
    const kept = (sc.childrenOf(id as never) as readonly NodeId[]).filter((c) => !parents.has(c) || parents.get(c) === id);
    for (const [c, p] of parents) if (p === id && !kept.includes(c as NodeId)) kept.push(c as NodeId);
    return kept;
  };
  return { overrides: NO_OVERRIDES, get, childrenOf, ...(sc.composition ? { composition: sc.composition as never } : {}) };
}

/** `(id) => where it draws` with `frame`'s poses in place of the stored ones, and `parents`' in place of the parent
 *  each has. A node `frame` does not name reads its document pose, derived from what it depends on at their framed
 *  poses where it derives; one it names reads the pose given. Overrides are never read. */
export function worldWith(
  sc: AnyScene,
  frame: ReadonlyMap<string, unknown> = new Map(),
  parents: ReadonlyMap<string, string | null> = new Map(),
): (id: string) => unknown {
  const view = framedView(sc, frame, parents);
  const poses = {
    getPose: (id: string) => (frame.has(id) ? frame.get(id) : documentPose(view, view.get(id as NodeId)!)),
    getParent: (id: string) => (parents.has(id) ? parents.get(id)! : (sc.get(id as never)?.parent ?? null) as string | null),
    definesFrame: (id: string) => {
      const n = sc.get(id as never);
      return n === undefined || definesFrame(n);
    },
  };
  return (id) => composeWorldPose(poses, id, sc.composition.compose);
}
