import {
  scenePoseFrame, targetTransformOf, worldToLocal, type RectPose, type Scene, type TargetTransform,
} from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { targetCorners } from '@weasel-js/core/engine';
import { diagramContainerOf } from './containers/trait';
import type { DiagramSceneData } from './dataTypes';
import { worldRectOf } from './overlays';
import type { ReorderSlots } from './reorder';

export const REORDER_FRAME = Symbol();

export type FramedReorderSlots = ReorderSlots & { [REORDER_FRAME]?: TargetTransform };

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

/** The geometry shared by item placement and member reordering. Clusters live in world space. */
export function reorderFrame(scene: DiagramScene, holder: string) {
  const node = scene.get(holder as NodeId);
  const poses = scenePoseFrame(scene);
  const box = node !== undefined && diagramContainerOf(node) !== null ? poses.world(node.id) as RectPose : null;
  const transform = box === null ? undefined : targetTransformOf(box);
  const boundsOf = (id: string): Bounds | null => {
    if (transform === undefined || transform.identity) return worldRectOf(scene, id);
    if (transform.toLocal === null || scene.get(id as NodeId) === undefined) return null;
    const member = poses.world(id as NodeId) as RectPose;
    const corners = targetCorners(member, targetTransformOf(member)).map((p) => worldToLocal(transform, p.x, p.y)!);
    const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  };
  return { box, transform, boundsOf };
}
