/**
 * Whether constraints hold on stored paths, which takes more than their
 * anchors' positions: how far each path's float32 storage can round them, and
 * which anchors a segment joins.
 */

import type { PolygonPath } from '../path';
import { unsatisfiedConstraints, type UnsatisfiedConstraintsOptions } from './check';
import { nextAnchors, pathAnchorPoints } from './pathConstraints';
import { constraintFits, type PathConstraint } from './types';

/** Options for {@link unsatisfiedPathConstraints}. */
export type UnsatisfiedPathConstraintsOptions = Pick<UnsatisfiedConstraintsOptions, 'axisAngle' | 'axisAngles' | 'projections'>;

/** Tests whether `paths` have what a constraint names: see {@link constraintFitsPaths}. */
function fitsIn(paths: readonly PolygonPath[]): (c: PathConstraint) => boolean {
  const nexts = paths.map(nextAnchors);
  const count = nexts.reduce((n, next) => n + next.length, 0);
  // Numbered over every path, so an anchor's next is only ever on its own.
  let base = 0;
  const next = nexts.flatMap((own) => {
    const from = base;
    base += own.length;
    return own.map((n) => (n < 0 ? -1 : from + n));
  });
  return (c) => {
    if (!constraintFits(c, count)) return false;
    if (c.kind !== 'onPath') return true;
    const [a, b] = c.segment;
    return next[a] === b || next[b] === a;
  };
}

/**
 * Whether `paths` have every part `c` names, its anchors numbered over theirs
 * one path after another: each anchor, and for an `onPath` a segment joining
 * the two it names.
 */
export function constraintFitsPaths(paths: readonly PolygonPath[], c: PathConstraint): boolean {
  return fitsIn(paths)(c);
}

/**
 * Indices of the constraints that do not hold on `paths`, their anchors
 * numbered over the paths' one path after another: those
 * `unsatisfiedConstraints` finds, each path's coordinates allowed the
 * rounding its storage puts into them, and those naming a part the paths do
 * not have, as an `onPath` does whose two anchors no segment joins.
 */
export function unsatisfiedPathConstraints(
  paths: readonly PolygonPath[],
  constraints: readonly PathConstraint[],
  opts: UnsatisfiedPathConstraintsOptions = {},
): number[] {
  const own = paths.map(pathAnchorPoints);
  const failing = new Set(unsatisfiedConstraints(own.flat(), constraints, {
    ...opts,
    float32: true,
    storedFrom: paths.flatMap((path, i) => own[i].map(() => path.origin)),
  }));
  const fits = constraints.some((c) => c.kind === 'onPath') ? fitsIn(paths) : () => true;
  return constraints.flatMap((c, i) => (failing.has(i) || !fits(c) ? [i] : []));
}
