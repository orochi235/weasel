import type { OngoingOverlay } from '@weasel-js/routing';
import { poseDescriptorForNode, rectFromPlane, scenePoseFrame, type PoseDescriptor } from '@weasel-js/core/engine';
import { planeOf } from '@weasel-js/core';
import type { LayerPlaneOf, NodeId, Scene } from '@weasel-js/core';
import type { MoveSession } from './session';
import type { Rect } from '@weasel-js/geom';

/** A container what is dragged or drawn may not land in, and the reason it gives. */
export interface MoveRefusal {
  id: NodeId;
  /** Its world bounds. */
  bounds: Rect;
  reason: string;
}

/** What a drag draws over a refusal: the container's outline, refused, and the reason at the pointer. */
export function refusalOverlays(refusal: MoveRefusal, pointer: { x: number; y: number }): OngoingOverlay[] {
  const { x, y, width, height } = refusal.bounds;
  const points = [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }, { x, y }];
  return [
    { kind: 'polyline', points, role: 'refused' },
    { kind: 'reason', at: { x: pointer.x, y: pointer.y }, text: refusal.reason },
  ];
}

/** `id`'s world bounds as the view shows it, carried by `plane` out of its layer's plane into the edited one. */
export function containerBounds(
  scene: Scene<unknown, string, unknown>, id: NodeId, descriptor: PoseDescriptor<unknown>, plane: LayerPlaneOf | null,
): Rect {
  const node = scene.get(id)!;
  const bounds = poseDescriptorForNode(descriptor, node).getBounds(scenePoseFrame(scene).world(id));
  const map = plane?.(node.layer) ?? null;
  return map ? rectFromPlane(map, bounds) : bounds;
}

/** {@link containerBounds}, as the move measures them. */
export function worldBoundsOf(session: MoveSession, id: NodeId): Rect {
  return containerBounds(session.scene, id, session.projection, (layer) => planeOf(session.view, layer));
}
