import { aabbCenter, rotatePoint, type RectPose } from '@weasel-js/core';
import { CORNER } from './drawBox';

type At = { x: number; y: number };

/** The share of the way along (dx, dy), from the center of a box, at which that line crosses the box's rounded
 *  outline. At 1 or more, the line ends inside. */
function shareToOutline(halfWidth: number, halfHeight: number, dx: number, dy: number): number {
  const share = Math.min(halfWidth / Math.abs(dx), halfHeight / Math.abs(dy));
  // The painter's radius, held as it holds it to half the smaller side, and the center of the corner's circle.
  const radius = Math.min(CORNER, halfWidth, halfHeight);
  const x = halfWidth - radius;
  const y = halfHeight - radius;
  if (!(Math.abs(dx) * share > x && Math.abs(dy) * share > y)) return share;
  // Past both, the line leaves through the corner's arc: the farther of its two crossings of the circle.
  const along = Math.abs(dx) * x + Math.abs(dy) * y;
  const length2 = dx * dx + dy * dy;
  return (along + Math.sqrt(along * along - length2 * (x * x + y * y - radius * radius))) / length2;
}

/** Where the straight line from a box's center toward `toward` crosses the box's outline, and the share of the way
 *  there that is: 1 or more when `toward` is inside the box. */
export function edgeToward(box: RectPose, toward: At): { at: At; share: number } {
  const center = aabbCenter(box);
  const turn = box.rotation ?? 0;
  // A turned box's edges are straight in its own frame, so the target is turned back into it first.
  const aim = rotatePoint(toward.x, toward.y, center.x, center.y, -turn);
  const dx = aim.x - center.x;
  const dy = aim.y - center.y;
  const share = shareToOutline(box.width / 2, box.height / 2, dx, dy);
  return { at: rotatePoint(center.x + dx * share, center.y + dy * share, center.x, center.y, turn), share };
}

/** The two points a link between two boxes runs between: on each box's outline, along the line between their
 *  centers. `null` while the boxes touch or overlap along that line, which leaves no gap to draw it in. */
export function linkEnds(from: RectPose, to: RectPose): [At, At] | null {
  const a = edgeToward(from, aabbCenter(to));
  const b = edgeToward(to, aabbCenter(from));
  // Each share is of the same line, from its own end, so together they reach 1 where the outlines meet.
  return a.share + b.share < 1 ? [a.at, b.at] : null;
}
