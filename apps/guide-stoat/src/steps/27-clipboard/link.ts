import { aabbCenter, type DerivedDep, type RectPose } from '@weasel-js/core';
import { linePath, type Path } from '@weasel-js/geom';
import { linkEnds } from '../25-followers/link';
import { CORNER } from './drawBox';

export { LINK_KEY, LINK_STROKE } from '../25-followers/link';

type At = { x: number; y: number };
/** One end of a link as the scene hands it over: the pose its box is shown at, in the link's own frame, which is all
 *  a link reads of it. `undefined` for a box the scene no longer holds. */
type End = Pick<DerivedDep<RectPose>, 'pose'> | undefined;

/** The two points a link runs between, on this step's boxes as they are drawn: `null` while a box is missing, or
 *  while the boxes touch or overlap, which leaves no gap to draw it in. */
function endsOf([from, to]: readonly End[]): [At, At] | null {
  return from && to ? linkEnds(from.pose, to.pose, CORNER) : null;
}

/** Whether a link between boxes at these two poses, in one frame, has a line to draw: boxes that touch or overlap
 *  leave it none, and a link written between them would be neither drawn nor picked. */
export function linkDraws(from: RectPose, to: RectPose): boolean {
  return linkEnds(from, to, CORNER) !== null;
}

/** A link's `derivePath`: the line the kit's painter draws and a press picks. `null` draws nothing. */
export function linkPath(_link: unknown, ends: readonly End[]): Path | null {
  const line = endsOf(ends);
  return line && linePath(line[0], line[1]);
}

/** A link's `derivePose`: the box around that line, which the selection's frame is drawn on. While the boxes touch or
 *  overlap, a zero-size box midway between their centers, so the link stays where its boxes are rather than fall back
 *  to the pose it stores. `null`, leaving it at that pose, only once a box is missing. */
export function linkPose(_link: unknown, ends: readonly End[]): RectPose | null {
  const [from, to] = ends;
  if (!from || !to) return null;
  const line = endsOf(ends);
  if (!line) {
    const a = aabbCenter(from.pose);
    const b = aabbCenter(to.pose);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width: 0, height: 0 };
  }
  const [a, b] = line;
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}
