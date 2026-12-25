import { targetTransformOf, useLatest, worldPoseOf, worldToLocal, type NodeId, type RectPose, type Scene, type SceneCanvasHit } from '@weasel-js/core';
import { rectContainsPoint } from '@weasel-js/geom';
import { useCallback } from 'react';
import type { DiagramSceneData } from './dataTypes';
import { diagramNodeOf } from './trait';

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

/** Whether world point `at` is on `id`'s header band: the top of its box in
 *  the box's own frame, so a rotated or transformed body is read as drawn. */
export function onHeaderBand(scene: DiagramScene, id: string, at: { x: number; y: number }): boolean {
  const node = scene.get(id as never);
  const header = node === undefined ? undefined : diagramNodeOf(node)?.header;
  const pose = header === undefined ? undefined : worldPoseOf(scene, id as NodeId);
  if (header === undefined || pose === undefined) return false;
  const local = worldToLocal(targetTransformOf(pose), at.x, at.y);
  return local !== null
    && rectContainsPoint({ x: pose.x, y: pose.y, width: pose.width, height: Math.min(header.height, pose.height) }, local.x, local.y);
}

/** Hears clicks on header bands: pass it as the canvas's `onClick`. */
export function useHeaderClick(
  scene: DiagramScene,
  onHeaderClick: ((nodeId: string) => void) | undefined,
): (hit: SceneCanvasHit | null) => void {
  const latest = useLatest(onHeaderClick);
  return useCallback((hit: SceneCanvasHit | null) => {
    if (hit !== null && latest.current !== undefined && onHeaderBand(scene, hit.id, hit.world)) latest.current(hit.id);
  }, [scene, latest]);
}
