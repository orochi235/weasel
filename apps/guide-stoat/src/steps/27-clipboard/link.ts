import { aabbCenter, linePath, rotatePoint, type DerivedDep, type Path, type RectPose, type Stroke } from '@weasel-js/core';
import { CORNER } from './drawBox';

/** The key a link's two functions are registered under: what a saved file holds in place of them. */
export const LINK_KEY = 'stoat:link';
/** A link's line: gray, two world units wide, with an arrowhead at the box it runs to. */
export const LINK_STROKE: Stroke = { paint: { color: '#525252' }, width: 2, markerEnd: 'arrow' };

type At = { x: number; y: number };
/** One end of a link as the scene hands it over: the pose its box is shown at, in the link's own frame, which is all
 *  a link reads of it. `undefined` for a box the scene no longer holds. */
type End = Pick<DerivedDep<RectPose>, 'pose'> | undefined;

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
function edgeToward(box: RectPose, toward: At): { at: At; share: number } {
  const center = aabbCenter(box);
  const turn = box.rotation ?? 0;
  // A turned box's edges are straight in its own frame, so the target is turned back into it first.
  const aim = rotatePoint(toward.x, toward.y, center.x, center.y, -turn);
  const dx = aim.x - center.x;
  const dy = aim.y - center.y;
  const share = shareToOutline(box.width / 2, box.height / 2, dx, dy);
  return { at: rotatePoint(center.x + dx * share, center.y + dy * share, center.x, center.y, turn), share };
}

/** The two points a link runs between: on each box's outline, along the line between their centers. `null` while a
 *  box is missing, or while the boxes touch or overlap along that line, which leaves no gap to draw it in. */
function endsOf([from, to]: readonly End[]): [At, At] | null {
  if (!from || !to) return null;
  const a = edgeToward(from.pose, aabbCenter(to.pose));
  const b = edgeToward(to.pose, aabbCenter(from.pose));
  // Each share is of the same line, from its own end, so together they reach 1 where the outlines meet.
  return a.share + b.share < 1 ? [a.at, b.at] : null;
}

/** Whether a link between boxes at these two poses, in one frame, has a line to draw: boxes that touch or overlap
 *  leave it none, and a link written between them would be neither drawn nor picked. */
export function linkDraws(from: RectPose, to: RectPose): boolean {
  return endsOf([{ pose: from }, { pose: to }]) !== null;
}

/** A link's `derivePath`: the line the kit's painter draws and a press picks. `null` draws nothing. */
export function linkPath(_link: unknown, ends: readonly End[]): Path | null {
  const line = endsOf(ends);
  return line && linePath(line[0], line[1]);
}

/** A link's `derivePose`: the box around that line, which the selection's frame is drawn on. `null` leaves the
 *  link at the pose it stores. */
export function linkPose(_link: unknown, ends: readonly End[]): RectPose | null {
  const line = endsOf(ends);
  if (!line) return null;
  const [a, b] = line;
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}
