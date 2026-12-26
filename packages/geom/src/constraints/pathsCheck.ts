/**
 * Whether constraints hold on stored paths, which takes more than their
 * anchors' positions: how far each path's float32 storage can round them, and
 * which anchors a segment joins.
 */

import type { PolygonPath } from '../path';
import { unsatisfiedConstraints, type UnsatisfiedConstraintsOptions } from './check';
import { orientedMaps, orientOnPath } from './orient';
import { nextAnchorsOver, pathAnchorPoints } from './pathConstraints';
import { constraintFits, type PathConstraint } from './types';

/** Options for {@link unsatisfiedPathConstraints}. */
export type UnsatisfiedPathConstraintsOptions = Pick<UnsatisfiedConstraintsOptions, 'axisAngle' | 'axisAngles' | 'projections'>;

/**
 * Whether `paths` have every part `c` names, its anchors numbered over theirs
 * one path after another: each anchor, and for an `onPath` a segment joining
 * the two it names, in either order.
 */
export function constraintFitsPaths(paths: readonly PolygonPath[], c: PathConstraint): boolean {
  const next = nextAnchorsOver(paths);
  return constraintFits(c, next.length) && orientOnPath(c, next) !== null;
}

/**
 * Indices of the constraints that do not hold on `paths`, their anchors
 * numbered over the paths' one path after another: those
 * `unsatisfiedConstraints` finds, each path's coordinates allowed the
 * rounding its storage puts into them, and those naming a part the paths do
 * not have, as an `onPath` does whose two anchors no segment joins. An
 * `onPath` naming its segment's anchors against the way the path runs is
 * measured on the curve drawn, its out and in handles read the way it runs.
 */
export function unsatisfiedPathConstraints(
  paths: readonly PolygonPath[],
  constraints: readonly PathConstraint[],
  opts: UnsatisfiedPathConstraintsOptions = {},
): number[] {
  const own = paths.map(pathAnchorPoints);
  const next = nextAnchorsOver(paths);
  const oriented = constraints.map((c) => orientOnPath(c, next));
  const failing = new Set(unsatisfiedConstraints(own.flat(), oriented.map((o, i) => o?.constraint ?? constraints[i]), {
    ...opts,
    ...(opts.projections ? { projections: oriented.map((o, i) => orientedMaps(opts.projections?.[i], !!o?.swapped)) } : {}),
    float32: true,
    storedFrom: paths.flatMap((path, i) => own[i].map(() => path.origin)),
  }));
  return constraints.flatMap((_, i) => (failing.has(i) || !oriented[i] ? [i] : []));
}
