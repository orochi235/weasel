import type { Path } from '@weasel-js/geom';
import { isPolygonPathPose } from 'core/geometry/autoPoseDescriptor';
import type { Node } from 'core/scene/types';
import { findShapeSilhouette } from 'canvas/shapeTrait/NodeShape';
import type { NodeSilhouetteCtx } from 'canvas/shapeTrait/nodeShapeTypes';

/** The outline `node` is drawn with at `pose` (default its own), in world
 *  coords: its painter's silhouette, else the pose when it is a polygon. Null
 *  for a node with neither. */
export function nodeOutline(
  node: Node<unknown, string, unknown>,
  pose: unknown = node.pose,
  ctx?: NodeSilhouetteCtx,
): Path | null {
  return findShapeSilhouette(node, pose, ctx) ?? (isPolygonPathPose(pose) ? pose : null);
}
