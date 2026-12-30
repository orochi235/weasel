/**
 * Path leaves as the kit's own path deps read and write them: geometry in
 * `data.path`, drawn through the box its pose describes.
 */
import type { Path } from '@weasel-js/geom';
import { poseLinearOf, worldEditToStorage, type PathInWorldPose } from '@weasel-js/geom';
import { isPathLike } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Node, Scene } from 'core/scene/types';
import { withoutShapeGenerator } from 'domains/paths/shapeGenerator';
import { withoutGeometryBoundData } from 'domains/paths/pathEditExtension';
import { withoutAnchorData } from 'domains/paths/anchorData';

/** A path leaf's world pose, and the box, rotation, and transform its path is drawn through. */
export interface DrawnPose {
  world: unknown;
  g: PoseDescriptor<unknown>;
  box: PathInWorldPose;
}

/** How `g` draws a leaf at `world`, or null for a pose it reads no finite box from. */
export function drawnPose(g: PoseDescriptor<unknown>, world: unknown): DrawnPose | null {
  const b = g.getBounds(world);
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return null;
  const rotation = g.getRotation?.(world) ?? 0;
  const transform = poseLinearOf(world) ?? undefined;
  return { world, g, box: { x: b.x, y: b.y, width: b.width, height: b.height, rotation, transform } };
}

/** A world-space piece as a world pose of the source's kind plus the path it draws. */
export function storePiece({ world, g, box }: DrawnPose, piece: Path): { pose: unknown; path: Path } {
  const keepsRotation = !!g.withRotation && g.supportsRotation?.(world) !== false;
  const rotation = box.rotation ?? 0;
  if (rotation !== 0 && !keepsRotation) {
    const baked = worldEditToStorage({ ...box, rotation: 0 }, piece);
    return { pose: g.fromBounds(baked.pose, world), path: baked.path };
  }
  const { pose: b, path } = worldEditToStorage(box, piece);
  // A singular transform has no way back, so the piece is stored as drawn, under a pose with neither it nor a turn.
  if (box.transform !== undefined && !poseLinearOf(b)) return { pose: g.fromBounds(b, world), path };
  const dst = { x: b.x, y: b.y, width: b.width, height: b.height };
  const src = g.getBounds(world);
  // No scale takes a flat source, a straight line say, to a piece with an extent across it: such a piece is
  // built from its own box. A transform the descriptor cannot carry onto it is baked into the piece as drawn.
  const widens = (src.width === 0 && dst.width !== 0) || (src.height === 0 && dst.height !== 0);
  if (widens && box.transform !== undefined && !g.withTransform) {
    const baked = worldEditToStorage({ x: box.x, y: box.y, width: box.width, height: box.height, rotation: 0 }, piece);
    return { pose: g.fromBounds(baked.pose, world), path: baked.path };
  }
  let pose = widens ? g.fromBounds(dst, world) : g.remapBounds(world, src, dst);
  if (widens && box.transform !== undefined) pose = g.withTransform!(pose, box.transform);
  return { pose: rotation !== 0 ? g.withRotation!(pose, rotation) : pose, path };
}

/** A source leaf's `data` for a piece cut from it: less its shape generator, its geometry-bound data, its
 *  per-anchor arrays, none of which describe the piece's anchors, and the `content` fields its painter drew
 *  from (`contentKeysOf`), which a path made from its outline does not draw. */
export function pieceData<T>(data: T, content: readonly string[] = []): T {
  const piece = withoutAnchorData(withoutGeometryBoundData(withoutShapeGenerator(data)));
  if (content.length === 0 || piece === null || typeof piece !== 'object') return piece;
  const drop = content.filter((k) => Object.hasOwn(piece, k));
  if (drop.length === 0) return piece;
  const out = { ...(piece as Record<string, unknown>) };
  for (const k of drop) delete out[k];
  return out as T;
}

/** The path a leaf stores, or null for one that is not a free path leaf: a
 *  group, a locked leaf, one whose geometry derives from other nodes. */
export function leafPath(scene: Scene<unknown, string, unknown>, node: Node<unknown, string, unknown>): Path | null {
  if (node.kind !== 'mark' || node.derivePath || node.derivePose) return null;
  if (scene.isLocked(node.id)) return null;
  const path = (node.data as { path?: unknown } | null)?.path;
  return isPathLike(path) ? path : null;
}
