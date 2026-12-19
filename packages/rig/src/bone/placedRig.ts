import type { Scale2 } from '@weasel-js/geom';
import type { ActionDeps } from '@weasel-js/routing';
import type { NodeId, Scene } from '@weasel-js/core';
import { placeSkeleton, worldPoseOf, type PoseDescriptor, type RigNodeData } from '@weasel-js/core';
import { jointPositions, type Skeleton } from '@weasel-js/animator';

const EMPTY: Skeleton = { joints: [] };

/** A rig node and its skeleton in the scene's space, as the rig tools edit and draw it. */
export interface PlacedRig {
  id: NodeId;
  skeleton: Skeleton;
  /** What `skeleton` was placed through, to unplace an edit of it. `undefined` is `AUTO_POSE_DESCRIPTOR`. */
  descriptor?: PoseDescriptor<unknown>;
}

/** The rig at node `id`, its skeleton placed through `descriptor`, an empty skeleton for a node that has none
 *  yet, or `null` when there is no such node. */
export function placedRig<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: NodeId | null,
  descriptor?: PoseDescriptor<unknown>,
): PlacedRig | null {
  const node = id === null ? undefined : scene.get(id);
  if (id === null || !node) return null;
  const local = (node.data as RigNodeData | null | undefined)?.skeleton ?? EMPTY;
  return { id, skeleton: placeSkeleton<unknown>(local, worldPoseOf(scene, id, 'document'), descriptor), ...(descriptor ? { descriptor } : {}) };
}

/** The view's scale as magnitudes: screen px per scene unit along each axis. */
export function viewScaleFor(deps: ActionDeps): Scale2 {
  const scale = deps.view?.get().scale ?? { x: 1, y: 1 };
  return { x: Math.abs(scale.x), y: Math.abs(scale.y) };
}

/** The joint of `skeleton` nearest `(x, y)` on screen and no more than `px` screen pixels from it, at the
 *  view scale `scale`; else `null`. */
export function screenJointAt(skeleton: Skeleton, x: number, y: number, px: number, scale: Scale2): string | null {
  let best: string | null = null;
  let bestD = px;
  for (const [name, p] of jointPositions(skeleton)) {
    const d = Math.hypot((p.x - x) * scale.x, (p.y - y) * scale.y);
    if (d <= bestD) {
      best = name;
      bestD = d;
    }
  }
  return best;
}

/** A subscription notified by each of `sources` that is defined. */
export function listenAll(
  ...sources: readonly (((fn: () => void) => () => void) | undefined)[]
): (fn: () => void) => () => void {
  return (fn) => {
    const offs = sources.map((source) => source?.(fn));
    return () => { for (const off of offs) off?.(); };
  };
}
