/**
 * One node's box in the pick index: a world box that every query's `hits`
 * accepts only inside of, before that query's own screen-pixel slop.
 *
 * The point query and the region query read a node differently, so the box is
 * the union of both: the region's `regionBoundsOf` through the node's own
 * descriptor, and the frame box the point query's `poseContainsRotated` tests,
 * grown in the pose's own frame by the ink's `outset`. A silhouette that can
 * reach past the pose box is in it too. A derived node is read
 * by its path alone, as both queries read it.
 */
import { transformPoint, boundsOfPath, poseFrameOf, type Path, type Rect } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import { derivedWorldBounds, findNodeShape, findShapeOverflow, mayOverflow, outsetInWorld, type NodeShapes } from 'canvas/shapeTrait/NodeShape';
import { AUTO_POSE_DESCRIPTOR, isPathLike, isRectPose } from 'core/geometry/autoPoseDescriptor';
import { framedBounds } from 'core/geometry/poseDescriptor';
import { regionBoundsOf } from 'core/geometry/regionHit';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import { poseDescriptorForNode, type PoseDescriptor } from 'core/geometry/poseDescriptor';

/** `[minX, minY, maxX, maxY]`, the layout `createBvh(2)` takes. */
export type Box2 = [number, number, number, number];

function grow(out: Box2, b: Rect, by: number): void {
  const x1 = b.x + b.width, y1 = b.y + b.height;
  out[0] = Math.min(out[0], Math.min(b.x, x1) - by);
  out[1] = Math.min(out[1], Math.min(b.y, y1) - by);
  out[2] = Math.max(out[2], Math.max(b.x, x1) + by);
  out[3] = Math.max(out[3], Math.max(b.y, y1) + by);
}

/** The local box `poseContainsRotated` tests, grown by `by` and carried through
 *  the pose's frame, as that function reads it. */
function framedBox(out: Box2, pose: unknown, d: PoseDescriptor<unknown>, by: number): void {
  const local: Rect = isPathLike(pose) ? boundsOfPath(pose) : d.getBounds(pose);
  const framed = d === AUTO_POSE_DESCRIPTOR ? pose : framedBounds(pose, d);
  const frame = poseFrameOf(framed);
  if (!frame) {
    grow(out, local, by);
    return;
  }
  const endX = local.x + local.width, endY = local.y + local.height;
  const x0 = Math.min(local.x, endX) - by, y0 = Math.min(local.y, endY) - by;
  const x1 = Math.max(local.x, endX) + by, y1 = Math.max(local.y, endY) + by;
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) {
    const [wx, wy] = transformPoint(frame, x, y);
    grow(out, { x: wx, y: wy, width: 0, height: 0 }, 0);
  }
}

/** Float error in a frame's round trip must not put an accepted point just outside. */
function pad(b: Box2): void {
  const e = 1e-9 * (1 + Math.max(Math.abs(b[0]), Math.abs(b[1]), Math.abs(b[2]), Math.abs(b[3])));
  b[0] -= e; b[1] -= e; b[2] += e; b[3] += e;
}

/** A view scale past any in use, at which what is sized on screen has no size in world. */
const LARGEST = 2 ** 20;
/** Two scales to tell by whether a silhouette is sized on screen. */
const AT_ONE = Object.freeze({ scale: 1 }), AT_TWO = Object.freeze({ scale: 2 });

const UNINHERITED = Object.freeze({ scale: 1 });

/** The ctx of a node that inherits nothing and derives no path, one for every node `shapes` paints. */
const plainCtx = createPart((shapes: NodeShapes) => Object.freeze({ scale: 1, shapes }));

/** Writes the box into `out` and returns the ink's reach measured on screen,
 *  which no world box can hold: a `{ px }` stroke's, or how far a silhouette sized
 *  on screen overflows the box. */
export function nodeBroadBox(
  node: object & { readonly kind?: string },
  pose: unknown,
  derived: Path | null | undefined,
  inherited: InheritedPaint | undefined,
  descriptor: PoseDescriptor<unknown>,
  out: Box2,
  shapes?: NodeShapes,
): number {
  const ctx = inherited !== undefined || derived != null ? { scale: 1, inherited, shapes, derivedPath: derived }
    : shapes === undefined ? UNINHERITED : plainCtx(shapes);
  const painter = findNodeShape(node as never, shapes);
  const ink = painter?.ink?.(node as never, pose, ctx) ?? null;
  const outset = Math.max(0, ink?.outset ?? 0);
  out[0] = out[1] = Infinity;
  out[2] = out[3] = -Infinity;
  if (derived) {
    const box = derivedWorldBounds(derived, pose);
    if (box) grow(out, box, outsetInWorld(pose, outset));
  } else {
    const own = poseDescriptorForNode(descriptor, node);
    if (descriptor === AUTO_POSE_DESCRIPTOR && own === descriptor && isRectPose(pose) && poseFrameOf(pose) === null) {
      // Both reads come to the pose rect itself.
      grow(out, pose, outset);
    } else {
      const region = regionBoundsOf(node, pose, own);
      if (region !== null) grow(out, region, outset);
      framedBox(out, pose, descriptor, outset);
    }
  }
  let past = 0;
  if (painter && mayOverflow(painter)) {
    // Sized on screen, it reaches as far in pixels as it does where the view is smallest, and in world as far as
    // where it is largest, whatever the view's scale.
    const screen = painter.silhouetteKey !== undefined
      && painter.silhouetteKey(node as never, AT_ONE) !== painter.silhouetteKey(node as never, AT_TWO);
    const upright = node.kind !== 'group' && derived == null && poseFrameOf(pose) === null;
    // The painter in hand answers for an upright box; any other goes through its frame.
    const over = upright && !screen && painter.overflowBounds ? painter.overflowBounds(node as never, pose, ctx)
      : findShapeOverflow(node as never, pose, screen ? { ...ctx, scale: LARGEST } : ctx);
    if (over) grow(out, over, outsetInWorld(pose, outset));
    const small = screen ? findShapeOverflow(node as never, pose, { ...ctx, scale: 1 / LARGEST }) : null;
    if (small) past = Math.max(out[0] - small.x, out[1] - small.y, small.x + small.width - out[2], small.y + small.height - out[3]) / LARGEST;
  }
  pad(out);
  return past + Math.max(0, ink?.outsetPx ?? 0);
}
