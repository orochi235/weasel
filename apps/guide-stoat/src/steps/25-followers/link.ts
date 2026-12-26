import { linePath, type DerivedDep, type Path, type RectPose, type Stroke } from '@weasel-js/core';
import { linkEnds } from '../23-containers/outline';

/** The key a link's two functions are registered under: what a saved file holds in place of them. */
export const LINK_KEY = 'stoat:link';
/** A link's line: gray, two world units wide, with an arrowhead at the box it runs to. */
export const LINK_STROKE: Stroke = { paint: { color: '#525252' }, width: 2, markerEnd: 'arrow' };

type At = { x: number; y: number };
/** One end of a link as the scene hands it over: the box and the pose it is shown at, in the link's own frame.
 *  `undefined` for a box the scene no longer holds. */
type End = DerivedDep<RectPose> | undefined;

/** The two points a link runs between: on each box's outline, along the line between their centers (Chapter 23's
 *  `linkEnds`). `null` while a box is missing, or while the boxes touch or overlap along that line, which leaves no
 *  gap to draw it in. */
function endsOf([from, to]: readonly End[]): [At, At] | null {
  return from && to ? linkEnds(from.pose, to.pose) : null;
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
