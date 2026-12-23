import { useEffect, useMemo, useState } from 'react';
import type { Skeleton } from '@weasel-js/animator';
import { bindRigOn, type BindRigOptions, type Rig } from './bindRig';
import { createRigSeat, resetSeat, seatBinding, type RigSeat } from './rigSeat';
import type { NodeId } from '../../core/scene/types';

/**
 * A {@link Rig} bound for the component's lifetime, its overrides dropped on
 * unmount. Rebinds — re-reading every node's rest pose — whenever an option's
 * identity changes, so hoist or memoize `scene`, `skeleton`, `bindings`, and `skins`.
 * A rebind keeps the rig's `target`, its pose, and the animations running on
 * it while the skeleton's joints keep their names and order. Given another `scene`,
 * it starts afresh there: a new `target` at the bind pose, unplaced.
 */
export function useRig<TPose>(options: BindRigOptions<TPose>): Rig {
  return useSeatedRig(options, useRigSeat(options.skeleton, options.scene));
}

/** A seat for the rig of `scene`, and of rig node `node` where it has one, that holds while
 *  `skeleton`'s joints keep their names and order, a pose target's axes; the next one takes over
 *  from it. Another scene's or another node's rig starts afresh. */
export function useRigSeat(skeleton: Skeleton, scene: object, node?: NodeId): RigSeat {
  const joints = JSON.stringify(skeleton.joints.map((joint) => joint.name));
  const [seated, setSeated] = useState(() => ({
    joints, scene, node, seat: createRigSeat(skeleton), retired: null as RigSeat | null,
  }));
  let now = seated;
  if (seated.scene !== scene || seated.node !== node) {
    now = { joints, scene, node, seat: createRigSeat(skeleton), retired: seated.seat };
  } else if (seated.joints !== joints) {
    now = { ...seated, joints, seat: createRigSeat(skeleton, seated.seat), retired: null };
  }
  if (now !== seated) setSeated(now);
  const { retired } = now;
  useEffect(() => { if (retired) resetSeat(retired); }, [retired]);
  return now.seat;
}

/** {@link useRig} on a seat that outlives a rebind. */
export function useSeatedRig<TPose>(options: BindRigOptions<TPose>, seat: RigSeat): Rig {
  const { scene, skeleton, bindings, skins, restPath, storePath, apply, descriptor } = options;
  const made = useMemo(() => {
    const bound = bindRigOn({ scene, skeleton, bindings, skins, restPath, storePath, apply, descriptor }, seat);
    seat.binding ??= bound.binding;
    return { seat, ...bound };
  }, [scene, skeleton, bindings, skins, restPath, storePath, apply, descriptor, seat]);
  useEffect(() => {
    seatBinding(made.seat, made.binding);
    return () => {
      // An animation still running on the target would show through a dropped binding again.
      if (made.seat.binding === made.binding) made.seat.binding = null;
      made.binding.drop();
    };
  }, [made]);
  return made.rig;
}
