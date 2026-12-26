/**
 * Which segment an `onPath` names, and which way it runs. Only the paths know
 * that; the point-level code (`solveConstraints`, `unsatisfiedConstraints`)
 * reads `segment[0]`'s out handle and `segment[1]`'s in handle as given. So a
 * path-level caller orients each `onPath` here first, over the paths' anchors
 * numbered one after another, and treats one no segment joins as failing.
 */

import type { ConstraintProjections } from './projection';
import type { PathConstraint } from './types';

/** An `onPath` as the paths run it: `swapped` when its pair was named against the run. */
export interface Oriented {
  constraint: PathConstraint;
  swapped: boolean;
}

/**
 * `c` with its `onPath` segment in the order the paths run it, given `next`, each anchor's next by the paths'
 * numbering (-1 where a path ends); null when no segment joins the two anchors it names. Where both
 * directions are drawn, a closed subpath of two anchors, the order named stands. Any other kind comes back as
 * it is.
 */
export function orientOnPath(c: PathConstraint, next: readonly number[]): Oriented | null {
  if (c.kind !== 'onPath') return { constraint: c, swapped: false };
  const [a, b] = c.segment;
  // -1 ends a path rather than naming an anchor, so an index the paths lack joins nothing.
  const own = (i: number) => Number.isInteger(i) && i >= 0 && i < next.length;
  if (!own(a) || !own(b)) return null;
  if (next[a] === b) return { constraint: c, swapped: false };
  if (next[b] === a) return { constraint: { ...c, segment: [b, a] }, swapped: true };
  return null;
}

/** `maps`, a constraint's projections, for its {@link orientOnPath} answer: an `onPath`'s segment slots 1 and 2 trade places when it swapped. */
export function orientedMaps(maps: ConstraintProjections | undefined, swapped: boolean): ConstraintProjections | undefined {
  if (!maps || !swapped) return maps;
  const out = [...maps];
  [out[1], out[2]] = [maps[2], maps[1]];
  return out;
}
