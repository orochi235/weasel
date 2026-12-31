import type { ActionDeps, NodeId } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import { drawnBoxesIn, type DrawnBoxes } from '../targets/drawnBoxes';
import type { GestureFrames } from '../../gestures/types';
import { carryPose, planeOf } from '../planes/planeInput';
import { nodeDescriptors, poseDescriptorOf } from '../depTypes/poseDescriptorDep';
import { planeToPlane } from 'core/viewport/parallax';
import { scenePoseFrame, type PoseFrame } from '../transforms/poseFrame';

/** A scene-backed gesture's {@link GestureFrames}, read through the action's deps. */
export function sceneGestureFrames(
  scene: Scene<unknown, string, unknown>,
  deps: Pick<ActionDeps, 'view' | 'poseDescriptor' | 'boundsIncludeStroke' | 'drawnBoxes'>,
  frame: PoseFrame<unknown> = scenePoseFrame(scene),
): GestureFrames<unknown> {
  const view = deps.view;
  let boxes: DrawnBoxes | undefined;
  const descriptorOf = nodeDescriptors(scene, poseDescriptorOf(deps.poseDescriptor));
  const plane = (layer: string | null) => (layer === null ? null : planeOf(view, layer));
  return {
    drawnBounds: (id, worldPose) => (boxes ??= drawnBoxesIn(scene, deps, frame)).aabb(id, worldPose),
    world: (id) => frame.world(id as NodeId),
    toWorld: (id, pose) => {
      const parent = frame.parentWorld(id as NodeId);
      return parent === null ? pose : frame.pc.compose(parent, pose);
    },
    toLocal: (id, worldPose) => frame.local(id as NodeId, worldPose),
    toLocalUnder: (parentId, worldPose) => frame.localUnder(parentId as NodeId | null, worldPose),
    planeOf: (layer) => planeOf(view, layer),
    acrossLayers: (id, pose, from, to) =>
      (from === to ? pose : carryPose(descriptorOf(id), pose, planeToPlane(plane(from), plane(to)))),
  };
}
