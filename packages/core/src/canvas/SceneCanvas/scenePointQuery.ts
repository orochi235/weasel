import { invert, multiply, scale as scaleMat, transformPoint, meanScale, pathContainsPoint, type Affine } from '@weasel-js/geom';
import type { PickBroad, PickCandidate, PickQuery } from 'canvas/picking/pickWalk';
import { findNodeShape, findShapeSilhouette, mayOverflow, outsetInWorld, overflowMeeting, shapeCoversPoint } from 'canvas/shapeTrait/NodeShape';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { toPlane } from 'core/viewport/parallax';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { ScreenSlop } from 'core/viewport/screenSlop';
import { poseContainsInFrame, poseContainsRotated } from './poseGeometry';

/** The point query `<SceneCanvas>`'s default pick asks: a world point with
 *  `pickTolerancePx` of screen slop, refined to the painter's ink when
 *  `shapePicking` is on. */
export function scenePointQuery<TPose>(
  d: PoseDescriptor<unknown>,
  shapePicking: boolean,
  pickTolerancePx: number,
  descriptorOf?: (node: PickCandidate<TPose>) => PoseDescriptor<unknown>,
): (px: number, py: number, s: { x: number; y: number }) => PickQuery<TPose> {
  // `s` makes the slop a screen distance, so the grab zone stays the same
  // apparent thickness at any zoom and on every axis. A `{ px }` stroke's
  // reach is on screen too, and joins the slop there.
  const pointQuery = (px: number, py: number, s: { x: number; y: number }): PickQuery<TPose> =>
    ({ ...bareQuery(px, py, s), broad: pointBroad(px, py, s, pickTolerancePx) });
  // A copy is tested by every walk, so the query carried into one asks no index.
  const bareQuery = (px: number, py: number, s: { x: number; y: number }, toScreen?: Affine, ofPaint = false): PickQuery<TPose> => {
    const scale = meanScale(s);
    const tolerance: ScreenSlop = toScreen === undefined ? { px: pickTolerancePx, scale: s } : { px: pickTolerancePx, scale: s, toScreen };
    return {
      scale,
      hits: (n, pose, derived, inherited, shapes) => {
        if (derived === null) return false;
        // The pre-filter has to be at least as generous as the refinement
        // that follows it, or it rejects points the refinement would have
        // claimed. A stroke reaches past the pose box by `outset` — a whole
        // stroke width for an outer align — on top of the pointer slop.
        const painter = shapePicking ? findNodeShape(n as never, shapes) : undefined;
        const ink = painter?.ink?.(n as never, pose, { scale, inherited, shapes, derivedPath: derived }) ?? null;
        // A derived node's pose is a placeholder — typically zero-sized at
        // the origin — so its own box rejects every point the path covers.
        // The path is the region to test instead, and `poseContainsInFrame`
        // reads a path-like geometry as one, or as its box with shape picking off.
        const slop = { ...tolerance, px: tolerance.px + (ink?.outsetPx ?? 0), reach: ink?.outset ?? 0 };
        const descriptor = ofPaint ? AUTO_POSE_DESCRIPTOR : descriptorOf?.(n) ?? d;
        const admitted = derived
          ? poseContainsInFrame(derived, px, py, slop, descriptor, pose, !shapePicking)
          : poseContainsRotated(pose, px, py, slop, descriptor, !shapePicking);
        // Ink past the box, as overflowing text's, is for the silhouette alone to judge.
        if (!admitted) {
          if (!mayOverflow(painter)) return false;
          const world = outsetInWorld(pose, slop.reach), x = world + slop.px / Math.abs(s.x), y = world + slop.px / Math.abs(s.y);
          const ctx = { scale, shapes, derivedPath: derived };
          if (overflowMeeting(n as never, pose, ctx, { x: px - x, y: py - y, width: 2 * x, height: 2 * y }) === null
            || findShapeSilhouette(n as never, pose, ctx) === null) return false;
        }
        // `shapeCoversPoint` narrows the rect to the ink the painter actually
        // lays down (and answers `true` for painters that have no silhouette,
        // so nothing becomes unpickable).
        return !shapePicking
          || shapeCoversPoint(n as never, pose, px, py, {
            tolerance, scale, derivedPath: derived, inherited, shapes,
          });
      },
      clipAdmits: (clip) => pathContainsPoint(clip, px, py),
      ofPaint: () => bareQuery(px, py, s, toScreen, true) as PickQuery<unknown>,
      inPlane: (m) => {
        const p = toPlane(m, { x: px, y: py });
        const next = { x: s.x / m.scale.x, y: s.y / m.scale.y };
        return toScreen === undefined ? pointQuery(p.x, p.y, next)
          : bareQuery(p.x, p.y, next, multiply(toScreen, scaleMat(1 / m.scale.x, 1 / m.scale.y)));
      },
      inCopy: (m) => {
        // A copy collapsed to a line or a point paints nothing to pick.
        const drawn = invert(m);
        if (!drawn) return undefined;
        const [x, y] = transformPoint(m, px, py);
        // Screen pixels per source unit across each source axis's edges: a step along x moves a point off a
        // line of constant x by |det| over the screen length of the y axis, which a shear leaves longer.
        const [a, b, c, d] = multiply(toScreen ?? scaleMat(s.x, s.y), drawn);
        const area = Math.abs(a * d - b * c);
        return bareQuery(x, y, {
          x: area / Math.hypot(c, d),
          y: area / Math.hypot(a, b),
        }, [a, b, c, d, 0, 0]);
      },
    };
  };
  return pointQuery;
}

/** The world box the point query's slop reaches, on the least-scaled axis. */
function pointBroad(px: number, py: number, s: { x: number; y: number }, tolerancePx: number): PickBroad {
  const least = Math.min(Math.abs(s.x), Math.abs(s.y));
  const r = tolerancePx / least;
  return { box: { x: px - r, y: py - r, width: 2 * r, height: 2 * r }, pxPerWorld: least };
}
