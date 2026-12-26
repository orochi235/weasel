import {
  aabbCenter, linePath, poseFrameInverseOf, poseFrameOf, type DerivedDep, type Path, type RectPose, type Stroke,
} from '@weasel-js/core';
import { transformPoint } from '@weasel-js/geom';
import { CORNER } from './drawBox';

/** The key a link's two functions are registered under: what a saved file holds in place of them. */
export const LINK_KEY = 'stoat:link';
/** A link's line: gray, two world units wide, with an arrowhead at the box it runs to. */
export const LINK_STROKE: Stroke = { paint: { color: '#525252' }, width: 2, markerEnd: 'arrow' };

type At = { x: number; y: number };
/** One end of a link as the scene hands it over: the box and the pose it is shown at, in the link's own frame.
 *  `undefined` for a box the scene no longer holds. */
type End = DerivedDep<RectPose> | undefined;

/** The share of the way along (dx, dy), from the center of a box, at which that line crosses the box's outline,
 *  its corners rounded by `corner`. At 1 or more, the line ends inside. */
function shareToOutline(halfWidth: number, halfHeight: number, dx: number, dy: number, corner: number): number {
  // An axis the line does not travel along never stops it, even on a box with no extent on that axis.
  const limit = (half: number, d: number) => (d === 0 ? Infinity : half / Math.abs(d));
  const share = Math.min(limit(halfWidth, dx), limit(halfHeight, dy));
  // The painter's radius, held as it holds it to half the smaller side, and the center of the corner's circle.
  const radius = Math.min(corner, halfWidth, halfHeight);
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

/** The two points a link between boxes at these poses runs between: on each box's outline as it is drawn, its
 *  corners rounded by `corner`, along the line between their centers. `null` while the boxes touch or overlap along
 *  that line, which leaves no gap to draw it in. Every later step's links end through this. */
export function linkEnds(from: RectPose, to: RectPose, corner: number): [At, At] | null {
  const a = edgeToward(from, aabbCenter(to), corner);
  const b = edgeToward(to, aabbCenter(from), corner);
  // Each share is of the same line, from its own end, so together they reach 1 where the outlines meet.
  return a.share + b.share < 1 ? [a.at, b.at] : null;
}

/** The ends of a link as the scene hands them over, or `null` while a box is missing or there is no gap. */
function endsOf([from, to]: readonly End[]): [At, At] | null {
  return from && to ? linkEnds(from.pose, to.pose, CORNER) : null;
}

/** Whether a link between boxes at these two poses, in one frame, has a line to draw. */
export function linkDraws(from: RectPose, to: RectPose): boolean {
  return linkEnds(from, to, CORNER) !== null;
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
