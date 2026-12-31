import type { Path } from '@weasel-js/geom';
import { findShapeSilhouette, type NodeShapes } from 'canvas/shapeTrait/NodeShape';
import { clipOutlineBy, ownClipBy, type ClipBearing } from 'core/scene/derived/booleanOfChildren';
import type { Node } from 'core/scene/types';

export type { ClipBearing } from 'core/scene/derived/booleanOfChildren';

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
  return clipOutlineBy(node, pose, () => findShapeSilhouette(node, pose, { derivedPath: derived?.() ?? null, shapes, scale }));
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
  // The rule a boolean group's operands read clips by too (`ownClipBy`), here with the scene's painters.
  return ownClipBy(node, pose, () => clipOutline(node as unknown as Node<unknown, string, TPose>, pose, derived, shapes, scale));
}
