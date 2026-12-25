import { worldPoseOf, type NodeId, type Scene, type SceneCanvasApi } from '@weasel-js/core';
import type { StoatLayer, StoatData } from '../40-export/model';

/**
 * Glides the canvas's camera to a node, at the zoom the view has, or further out for a node too big to fit. It aims
 * at the node's document pose, where any move under way will land. A glide already in flight is fit from where it is
 * heading, so a second pick turns the camera from there, with no jump.
 */
// --8<-- [start:ease-camera-to]
export function easeCameraTo(canvas: SceneCanvasApi, scene: Scene<StoatData, StoatLayer>, id: NodeId): void {
  const bounds = worldPoseOf(scene, id, 'document');
  if (bounds) canvas.animateViewToBounds(bounds, { zoom: 'out' });
}
// --8<-- [end:ease-camera-to]
