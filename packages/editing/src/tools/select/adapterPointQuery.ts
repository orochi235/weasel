import {
  invert, transformPoint, boundsOfPath, meanScale, pathContainsPoint, poseFrameOf, poseFrameInverseOf, type Affine,
  type Scale2, type FramedRect as Bounds,
} from '@weasel-js/geom';
import { shapeCoversPoint, ownClipOf, findShapeInk, findShapeOverflow, findShapeSilhouette } from '@weasel-js/core';
import type { PickQuery } from '@weasel-js/core';
import { framedBounds, poseDescriptorForNode, positiveBox, type PoseDescriptor, toPlane } from '@weasel-js/core/engine';
import type { SceneNode as Node } from '@weasel-js/core/engine';

const UNIT: Scale2 = { x: 1, y: 1 };

/**
 * The point query `useSelectTool`'s default `pickEvery` asks of a bare adapter:
 * a point at (px, py) with `t` world units of slop, under a view whose scale is
 * `s` (default 1). The box first (cheap), then the painter's ink when
 * `preciseLeaves` asks for it and it is available. A painter with no
 * `silhouette` — or one that returns null, as text-tools' `kit:text` does for an
 * empty node — keeps the box answer.
 *
 * Leaves and groups take one box test ({@link inPoseBox}): the box normalized,
 * so a mirrored pose's signed extents still bound it, and the point taken into
 * the pose's own frame, so a rotated, scaled or translated pose is hit where it
 * is drawn. The padding is expressed in that frame: the world slop and the
 * stroke's reach past the outline divided by the frame's scale, and a screen
 * reach (`outsetPx`) by the view's scale as well. It is never less generous than
 * the silhouette test that follows.
 *
 * A node that derives its path is tested against that path's box: its own pose
 * is a placeholder, and the box of a straight route has no area to land in
 * without the slop.
 */
export function adapterPointQuery<TPose>(
  d: PoseDescriptor<TPose>,
  preciseLeaves: boolean,
): (px: number, py: number, t: number, s?: Scale2) => PickQuery<TPose> {
  const pointQuery = (px: number, py: number, t: number, s: Scale2 = UNIT): PickQuery<TPose> => {
    const scale = meanScale(s);
    // A screen pixel is the most world on the least-scaled axis.
    const least = Math.min(Math.abs(s.x), Math.abs(s.y)) || 1;
    return {
      scale,
      hits: (node, pose, derived, inherited, shapes) => {
        const g = poseDescriptorForNode(d, node);
        if (node.kind === 'group') {
          // A group paints nothing and is hit across its box, within its own clip when it declares one, since
          // only what shows there is its. Ancestor clips are the walk's business.
          if (!inPoseBox(g, pose, px, py, { world: 0, local: 0 })) return false;
          const own = ownClipOf(node, pose, () => derived, shapes);
          return own === null || pathContainsPoint(own, px, py);
        }
        const leaf = node as Node<unknown, string, TPose>;
        const ink = preciseLeaves ? findShapeInk(leaf, pose, { inherited, shapes, derivedPath: derived, scale }) : null;
        const slop = preciseLeaves || derived ? t : 0;
        const reachPx = (ink?.outsetPx ?? 0) / least;
        const outset = ink?.outset ?? 0;
        const admitted = derived
          ? withinBox(boundsOfPath(derived), px, py, slop + outset + reachPx)
          : inPoseBox(g, pose, px, py, { world: slop + reachPx, local: outset });
        if (!admitted
            && !(preciseLeaves && overflowHolds(leaf, pose, px, py, slop + outset + reachPx, { derivedPath: derived, shapes, scale }))) {
          return false;
        }
        if (!preciseLeaves) return true;
        return shapeCoversPoint(leaf, pose, px, py, { tolerance: t, scale, derivedPath: derived, inherited, shapes });
      },
      clipAdmits: (clip) => pathContainsPoint(clip, px, py),
      inPlane: (m) => {
        const p = toPlane(m, { x: px, y: py });
        return pointQuery(p.x, p.y, t * meanScale(m.scale), { x: s.x / m.scale.x, y: s.y / m.scale.y });
      },
      inCopy: (m) => {
        // A copy collapsed to a line or a point paints nothing to pick.
        const drawn = invert(m);
        if (!drawn) return undefined;
        const [x, y] = transformPoint(m, px, py);
        // Screen pixels per source unit across each source axis's edges, as the scene's own query reads them.
        const area = Math.abs(s.x * s.y * (drawn[0] * drawn[3] - drawn[1] * drawn[2]));
        return pointQuery(x, y, t * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), {
          x: area / Math.hypot(s.x * drawn[2], s.y * drawn[3]),
          y: area / Math.hypot(s.x * drawn[0], s.y * drawn[1]),
        });
      },
    };
  };
  return pointQuery;
}

/** Whether (px, py) is within `pad` of `b`, normalized. */
function withinBox(b: Bounds, px: number, py: number, pad: number): boolean {
  const n = positiveBox(b);
  return px >= n.x - pad && px <= n.x + n.width + pad && py >= n.y - pad && py <= n.y + n.height + pad;
}

/**
 * Whether the world point (px, py) is in `pose`'s box, tested in the pose's own frame: the box normalized, padded by
 * `pad.local` (a reach drawn in that frame, as a stroke's is) and by `pad.world`, a world distance taken into the
 * frame at its least scale, so the padding is never smaller than the world distance it stands for. A pose whose frame
 * is singular draws nothing and holds nothing.
 */
function inPoseBox<TPose>(
  g: PoseDescriptor<TPose>, pose: TPose, px: number, py: number, pad: { world: number; local: number },
): boolean {
  const framed = framedBounds(pose, g);
  const frame = poseFrameOf(framed);
  const b = g.getBounds(pose);
  if (!frame) return withinBox(b, px, py, pad.world + pad.local);
  const back = poseFrameInverseOf(framed);
  if (!back) return false;
  const [x, y] = transformPoint(back, px, py);
  // A frame that shrinks makes a world distance longer in its own units, and one that grows a reach drawn in it
  // reaches further in world: each is taken at the frame's least scale, which never pads short.
  const k = leastSingular(frame);
  const local = pad.local * Math.max(1, 1 / k);
  return withinBox(b, x, y, (k > 0 ? pad.world / k : Infinity) + local);
}

/** The least singular value of an affine's linear part: the least a unit length in its source can come out. */
function leastSingular(m: Affine): number {
  const [a, b, c, d] = m;
  const p = a * a + b * b + c * c + d * d;
  const det = a * d - b * c;
  const q = Math.sqrt(Math.max(0, p * p - 4 * det * det));
  return Math.sqrt(Math.max(0, (p - q) / 2));
}

/** Whether the point can be on `node`'s silhouette past its pose box: within `slop` of where its painter says that reaches. */
function overflowHolds<TPose>(
  node: Node<unknown, string, TPose>, pose: TPose, px: number, py: number, slop: number, ctx: Parameters<typeof findShapeOverflow>[2],
): boolean {
  const b = findShapeOverflow(node, pose, ctx);
  if (b === null || !withinBox(b, px, py, slop)) return false;
  return findShapeSilhouette(node, pose, ctx) !== null;
}
