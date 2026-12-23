import { useEffect, useMemo, useState } from 'react';
import type { Skeleton } from '@weasel-js/animator';
import { bindRigOn, type BindRigOptions, type Rig } from './bindRig';
import { createRigSeat, seatBinding, type RigSeat } from './rigSeat';

/**
 * A {@link Rig} bound for the component's lifetime, its overrides dropped on
 * unmount. Rebinds — re-reading every node's rest pose — whenever an option's
 * identity changes, so hoist or memoize `skeleton`, `bindings`, and `skins`.
 * A rebind keeps the rig's `target`, its pose, and the animations running on
 * it while the skeleton's joints keep their names and order.
 */
export function useRig<TPose>(options: BindRigOptions<TPose>): Rig {
  return useSeatedRig(options, useRigSeat(options.skeleton));
}

/** A seat that holds while `skeleton`'s joints keep their names and order, a pose target's
 *  axes; the next one takes over from it. */
export function useRigSeat(skeleton: Skeleton): RigSeat {
  const joints = JSON.stringify(skeleton.joints.map((joint) => joint.name));
  const [seated, setSeated] = useState(() => ({ joints, seat: createRigSeat(skeleton) }));
  if (seated.joints === joints) return seated.seat;
  const seat = createRigSeat(skeleton, seated.seat);
  setSeated({ joints, seat });
  return seat;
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
