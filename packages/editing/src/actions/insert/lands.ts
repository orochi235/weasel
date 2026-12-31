import { AUTO_POSE_DESCRIPTOR, insertPreviewExtent, sceneWorldUnder } from '@weasel-js/core/engine';
import { isPaged, rectFromPlane, outputGridOf, pasteboardOn, poseDescriptorForNode, quantizedShape } from '@weasel-js/core';
import type { Scene, InsertDep, InsertEnds, InsertExtras, PoseDescriptor } from '@weasel-js/core/engine';
import type { LayerPlaneOf } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import type { InsertSession } from './session';

/** Whether the node an insert stores can land off the extent it made: the scene quantizes what it stores, or a page
 *  with the pasteboard off moves a node onto itself. Only then is the dep asked for its node, so a preview does not
 *  ask a consumer's factory for a node on every frame. */
function landingCanMove(scene: Scene<unknown, string, unknown>): boolean {
  return (scene.quantize?.stored !== undefined && outputGridOf(scene) !== undefined) || (isPaged(scene) && !pasteboardOn(scene));
}

/**
 * Where an insert's shape lands when it lands off the extent it made, for the
 * preview's `lands` and the box the behaviors are handed: the node the `insert`
 * dep would store (`peek`), run through the scene's quantize rule, its pose taken
 * to world as the scene shows its parent (`sceneWorldUnder`), and measured
 * through `descriptor`'s own descriptor for it, kind and all. `undefined` when
 * that is the extent it made, when nothing can move it (no stored grid, no page
 * keeping it on), or when the dep cannot say what it would make.
 */
export function insertLanding(
  scene: Scene<unknown, string, unknown>,
  dep: Pick<InsertDep, 'peek'>,
  bounds: Bounds,
  extras: InsertExtras,
  ends?: InsertEnds,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  planeOf: LayerPlaneOf | null = null,
): Bounds | undefined {
  if (!landingCanMove(scene)) return undefined;
  const node = dep.peek?.(bounds, extras, ends);
  if (!node) return undefined;
  const stored = { ...node, ...quantizedShape(scene, node) };
  const storedBounds = poseDescriptorForNode(descriptor, stored as never).getBounds(sceneWorldUnder(scene, node.parent as NodeId | null, stored.pose));
  const plane = planeOf?.(node.layer);
  const at = plane ? rectFromPlane(plane, storedBounds) : storedBounds;
  const made = insertPreviewExtent({ shape: extras.kind, bounds, extras }).bounds;
  if (at.x === made.x && at.y === made.y && at.width === made.width && at.height === made.height) return undefined;
  return { x: at.x, y: at.y, width: at.width, height: at.height };
}

/** The extent the shape lands at, for an insert in flight: where the dep would store it when that is off the extent it
 *  made (`insertLanding`), else that extent. The preview's `lands` and the box each behavior is handed. */
export function landedBounds(
  session: Pick<InsertSession, 'scene' | 'dep' | 'descriptor' | 'plane' | 'planeOf'>,
  shape: { bounds: Bounds; extras: InsertExtras; ends: InsertEnds },
): { lands: Bounds | undefined; bounds: Bounds } {
  const plane = session.plane();
  const ends = plane ? { ...shape.ends, plane } : shape.ends;
  const lands = session.scene && insertLanding(session.scene, session.dep, shape.bounds, shape.extras, ends, session.descriptor, session.planeOf);
  return { lands: lands || undefined, bounds: lands || insertPreviewExtent({ shape: shape.extras.kind, bounds: shape.bounds, extras: shape.extras }).bounds };
}
