import { aabbCenter, poseFrameInverseOf, poseFrameOf, roundRectPath, type RectPose } from '@weasel-js/core';
import { transformPoint } from '@weasel-js/geom';

type At = { x: number; y: number };

/** The share of the way along (dx, dy), from the center of a box, at which that line leaves the box's outline as the
 *  painter draws it: the rounded rect at radius `corner`, its corners as their straight chords. At 1 or more, the line
 *  ends inside. */
function shareToOutline(halfWidth: number, halfHeight: number, dx: number, dy: number, corner: number): number {
  // An axis the line does not travel along never stops it, even on a box with no extent on that axis.
  const limit = (half: number, d: number) => (d === 0 ? Infinity : half / Math.abs(d));
  const square = Math.min(limit(halfWidth, dx), limit(halfHeight, dy));
  // A box with no extent on an axis is a line, whose ends are where its square ones are.
  if (halfWidth === 0 || halfHeight === 0) return square;
  // The outline is convex about its center, so the line leaves through one edge: the nearest one it crosses.
  const { coords } = roundRectPath(-halfWidth, -halfHeight, 2 * halfWidth, 2 * halfHeight, corner);
  const n = coords.length / 2;
  let share = Infinity;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const px = coords[2 * i]!;
    const py = coords[2 * i + 1]!;
    const ex = coords[2 * j]! - px;
    const ey = coords[2 * j + 1]! - py;
    const across = dx * ey - dy * ex;
    if (across === 0) continue;
    const t = (px * ey - py * ex) / across;
    const u = (px * dy - py * dx) / across;
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && t < share) share = t;
  }
  return Number.isFinite(share) ? share : square;
}

/** Where the straight line from a box's center toward `toward` crosses the box's outline, and the share of the way
 *  there that is: 1 or more when `toward` is inside the box. */
function edgeToward(box: RectPose, toward: At, corner: number): { at: At; share: number } {
  const center = aabbCenter(box);
  // The box is drawn through its pose's frame: a turn, and any skew a resize left in `transform`, both about its
  // center. Its edges are straight in its own frame, so the target is mapped back into it, and the crossing out again.
  // A frame maps a line to a line and keeps the shares along it, so the share holds in the world too.
  const frame = poseFrameOf(box);
  const inverse = poseFrameInverseOf(box);
  // A frame that flattens the box maps nothing back: the box is a line through its center, and the link leaves there.
  if (frame && !inverse) return { at: center, share: 0 };
  const [ax, ay] = inverse ? transformPoint(inverse, toward.x, toward.y) : [toward.x, toward.y];
  const dx = ax - center.x;
  const dy = ay - center.y;
  const share = shareToOutline(box.width / 2, box.height / 2, dx, dy, corner);
  const [x, y] = frame
    ? transformPoint(frame, center.x + dx * share, center.y + dy * share)
    : [center.x + dx * share, center.y + dy * share];
  return { at: { x, y }, share };
}

/** The two points a link between boxes at these poses runs between: on each box's outline as the painter draws it,
 *  its corners rounded by `corner`, along the line between their centers. `null` while the boxes touch or overlap along
 *  that line, which leaves no gap to draw it in. */
export function linkEnds(from: RectPose, to: RectPose, corner: number): [At, At] | null {
  const a = edgeToward(from, aabbCenter(to), corner);
  const b = edgeToward(to, aabbCenter(from), corner);
  // Each share is of the same line, from its own end, so together they reach 1 where the outlines meet.
  return a.share + b.share < 1 ? [a.at, b.at] : null;
}
