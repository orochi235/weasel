import { transformPoint, boundsOfPath, meanScale, pathContainsPoint, rectContainsPoint, poseFrameOf, poseFrameInverseOf } from '@weasel-js/geom';
import { shapeCoversPoint, ownClipOf, findShapeInk } from '@weasel-js/core';
import type { PickQuery } from '@weasel-js/core';
import { framedBounds, poseDescriptorForNode, type PoseDescriptor, toPlane } from '@weasel-js/core/engine';
import type { SceneNode as Node } from '@weasel-js/core/engine';

/**
 * The point query `useSelectTool`'s default `pickEvery` asks of a bare adapter:
 * a point at (px, py) with `t` world units of slop. AABB first (cheap), then
 * the painter's ink when `preciseLeaves` asks for it and it is available. A
 * painter with no `silhouette` — or one that returns null, as text-tools' `kit:text` does
 * for an empty node — keeps the AABB answer.
 *
 * The box pre-filter is tested in the pose's own frame, so a rotated shape is
 * hit where it is drawn, and grown by the slop and, under `preciseLeaves`, by
 * how far the painter's stroke reaches past the outline.
 *
 * A node that derives its path is tested against that path's box: its own pose
 * is a placeholder, and the box of a straight route has no area to land in
 * without the slop.
 */
export function adapterPointQuery<TPose>(
  d: PoseDescriptor<TPose>,
  preciseLeaves: boolean,
): (px: number, py: number, t: number) => PickQuery<TPose> {
  const pointQuery = (px: number, py: number, t: number): PickQuery<TPose> => ({
    hits: (node, pose, derived, inherited, shapes) => {
      const b = derived ? boundsOfPath(derived) : poseDescriptorForNode(d, node).getBounds(pose);
      if (node.kind !== 'group') {
        const local = derived ? { x: px, y: py } : inFrameOf(poseDescriptorForNode(d, node), pose, px, py);
        if (!local) return false;
        const ink = preciseLeaves ? findShapeInk(node as Node<unknown, string, TPose>, pose, { inherited, shapes, derivedPath: derived }) : null;
        const slop = (preciseLeaves || derived ? t : 0) + (ink ? ink.outset + (ink.outsetPx ?? 0) : 0);
        if (!(local.x >= b.x - slop && local.x <= b.x + b.width + slop
              && local.y >= b.y - slop && local.y <= b.y + b.height + slop)) {
          return false;
        }
        if (!preciseLeaves) return true;
        return shapeCoversPoint(
          node as Node<unknown, string, TPose>, pose, px, py, { tolerance: t, derivedPath: derived, inherited, shapes },
        );
      }
      // A group paints nothing and is hit across its box, within its own clip
      // when it declares one, since only what shows there is its. Ancestor
      // clips are the walk's business.
      if (!rectContainsPoint(b, px, py)) return false;
      const own = ownClipOf(node, pose, () => derived, shapes);
      return own === null || pathContainsPoint(own, px, py);
    },
    clipAdmits: (clip) => pathContainsPoint(clip, px, py),
    inPlane: (m) => {
      const p = toPlane(m, { x: px, y: py });
      return pointQuery(p.x, p.y, t * meanScale(m.scale));
    },
    inCopy: (m) => {
      const [x, y] = transformPoint(m, px, py);
      return pointQuery(x, y, t * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])));
    },
  });
  return pointQuery;
}

/** (px, py) taken back through the rotation and `transform` the pose is drawn in, into its own box's frame; null for a
 *  pose whose frame is singular, which draws nothing. */
function inFrameOf<TPose>(d: PoseDescriptor<TPose>, pose: TPose, px: number, py: number): { x: number; y: number } | null {
  const framed = framedBounds(pose, d);
  if (!poseFrameOf(framed)) return { x: px, y: py };
  const back = poseFrameInverseOf(framed);
  if (!back) return null;
  const [x, y] = transformPoint(back, px, py);
  return { x, y };
}
