import { RECT_POSE_DESCRIPTOR } from '@weasel-js/core';
import type { PoseDescriptor, Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Animator } from '@weasel-js/animator';
import { transitionCancelKey } from './cancelKey';
import type { JoinPose } from './joinPoses';
import { interruptNode } from './liveTransitions';
import { createTransition } from './transition';
import type { D3Selection } from './types';

/** @internal */
export function createSelection<TData, TPose>(
  scene: Scene<unknown, string, TPose>,
  ids: readonly NodeId[],
  data: readonly TData[],
  /** Shared with every selection filtered from this one; the first transition to start on a
   *  node takes its entry. */
  joinPoses: ReadonlyMap<NodeId, JoinPose<TPose>>,
  animator: Animator | undefined,
  geometry: PoseDescriptor<TPose> | undefined,
  incarnations: ReadonlyMap<NodeId, number | undefined> = new Map(
    ids.map((id) => [id, scene.incarnation(id)]),
  ),
): D3Selection<TData, TPose> {
  const sel: D3Selection<TData, TPose> = {
    ids,
    data,
    filter(pred) {
      const subset: NodeId[] = [];
      const subData: TData[] = [];
      for (let i = 0; i < data.length; i++) {
        if (pred(data[i], i)) {
          subset.push(ids[i]);
          subData.push(data[i]);
        }
      }
      return createSelection(
        scene, subset, subData, joinPoses, animator, geometry, incarnations,
      );
    },
    each(fn) {
      for (let i = 0; i < ids.length; i++) fn(data[i], ids[i], i);
      return sel;
    },
    transition(name?: string) {
      if (!animator) {
        throw new Error(
          'd3Bind.transition: pass `animator` in D3BindOptions to enable transitions',
        );
      }
      const resolvedGeometry = (geometry ??
        (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>));
      return createTransition({
        scene,
        animator,
        geometry: resolvedGeometry,
        ids,
        data,
        joinPoses,
        incarnations,
        name: name ?? '',
      });
    },
    interrupt(name?: string) {
      if (!animator) return sel;
      for (const id of ids) {
        // A node since removed and replaced under its id is not this selection's.
        if (scene.incarnation(id) !== incarnations.get(id)) continue;
        interruptNode(animator, transitionCancelKey(scene, name ?? '', id));
      }
      return sel;
    },
  };
  return sel;
}
