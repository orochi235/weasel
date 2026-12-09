import { pathThroughPoseFrame, type Path } from '@weasel-js/geom';
import { findShapeSilhouette, nodeShapesOf, type NodeShapes } from 'canvas/NodeShape';
import { isRectPose } from 'core/geometry/autoPoseDescriptor';
import { nodeMemo } from 'core/scene/nodeMemo';
import { setDepClipReader } from 'core/scene/booleanOfChildren';
import type { ClipFromPoseFn, Node, NodeClip } from 'core/scene/types';
import { groupBoxPath } from './nodeShapes/groupBoxPainter';

/** What a node's own clip is read from: its `clipFromPose`, else its `clip`. */
export interface ClipBearing<TPose> {
  clipFromPose?: ClipFromPoseFn<TPose>;
  clip?: NodeClip;
}

/**
 * What a node declaring `clip: 'outline'` clips its children to, in world
 * coordinates: the silhouette of whichever painter claims it, the rect
 * fallback's box included, else for a group its box, or `null`. `derived`
 * supplies a derived path when there is one. `scale` is the view scale the
 * node is drawn at, which a `{ px }` text outline is laid out at.
 */
export function clipOutline<TPose>(
  node: Node<unknown, string, TPose>,
  pose: TPose,
  derived?: () => Path | null | undefined,
  shapes?: NodeShapes,
  scale?: number,
): Path | null {
  const sil = findShapeSilhouette(node, pose, { derivedPath: derived?.() ?? null, shapes, scale });
  if (sil !== null || node.kind !== 'group' || !isRectPose(pose)) return sil;
  return nodeMemo(node, 'shape:group-box-clip', pose, () => pathThroughPoseFrame(groupBoxPath(pose), pose));
}

/** The clip a node imposes on its children, or null when it imposes none:
 *  its `clipFromPose` when it has one, else its {@link clipOutline} when it
 *  declares `clip: 'outline'`. */
export function ownClipOf<TPose>(
  node: ClipBearing<TPose>,
  pose: TPose,
  derived?: () => Path | null | undefined,
  shapes?: NodeShapes,
  scale?: number,
): Path | null {
  if (typeof node.clipFromPose === 'function') return node.clipFromPose(pose);
  if (node.clip !== 'outline') return null;
  return clipOutline(node as unknown as Node<unknown, string, TPose>, pose, derived, shapes, scale);
}

// A group operand of a boolean group is cut to the clip it shows its children through.
setDepClipReader((dep) => ownClipOf(
  dep.node as ClipBearing<unknown>, dep.pose, () => dep.path, dep.scene ? nodeShapesOf(dep.scene) : undefined,
));
