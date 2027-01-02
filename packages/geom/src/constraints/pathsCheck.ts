/**
 * Whether constraints hold on stored paths, which takes more than their
 * anchors' positions: how far each path's float32 storage can round them, and
 * which anchors a segment joins.
 */

import type { PolygonPath } from '../path';
import { unsatisfiedConstraints, type UnsatisfiedConstraintsOptions } from './check';
import { conflictingConstraints, type ConflictingConstraintsOptions } from './conflicts';
import { orientedMaps, orientOnPath } from './orient';
import { nextAnchorsOver, pathAnchorPoints } from './pathConstraints';
import { setReferenceSlots } from './referenceSlots';
import { constraintAnchors, constraintFits, mapConstraintAnchors, type PathConstraint } from './types';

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
  const prepared = preparePathConstraints(paths, constraints, opts);
  return unsatisfiedConstraints(prepared.points, prepared.constraints, prepared.options);
}

/** Options for {@link conflictingPathConstraints}, which supplies the paths' storage precision. */
export type ConflictingPathConstraintsOptions = Omit<ConflictingConstraintsOptions, 'float32' | 'storedFrom'>;

/** Minimal conflicts on stored paths, including constraints naming a segment that is missing. */
export function conflictingPathConstraints(
  paths: readonly PolygonPath[],
  constraints: readonly PathConstraint[],
  opts: ConflictingPathConstraintsOptions = {},
): number[] {
  const prepared = preparePathConstraints(paths, constraints, opts);
  return conflictingConstraints(prepared.points, prepared.constraints, prepared.options);
}

function preparePathConstraints(
  paths: readonly PolygonPath[],
  constraints: readonly PathConstraint[],
  opts: ConflictingPathConstraintsOptions,
) {
  const own = paths.map(pathAnchorPoints);
  const next = nextAnchorsOver(paths);
  const oriented = constraints.map((c) => orientOnPath(c, next));
  const first = new Map<PolygonPath, number>();
  const aliases = new Map<number, number>();
  let offset = 0;
  paths.forEach((path, i) => {
    const base = first.get(path);
    if (base === undefined) first.set(path, offset);
    else own[i].forEach((_, j) => { aliases.set(offset + j, base + j); });
    offset += own[i].length;
  });
  const cannotApply: PathConstraint = { kind: 'fixed', anchor: -1 };
  return {
    points: own.flat(),
    constraints: oriented.map((o) => {
      if (!o) return cannotApply;
      const original = constraintAnchors(o.constraint);
      if (!original.some((a) => aliases.has(a))) return o.constraint;
      const prepared = mapConstraintAnchors(o.constraint, (a) => aliases.get(a) ?? a);
      if (!prepared) return cannotApply;
      const byAnchor = new Map<number, number>();
      let ambiguous = false;
      for (const source of original) {
        const anchor = aliases.get(source) ?? source;
        const prior = byAnchor.get(anchor);
        if (prior !== undefined && prior !== source) ambiguous = true;
        byAnchor.set(anchor, source);
      }
      setReferenceSlots(prepared, { byAnchor, ambiguous });
      return prepared;
    }),
    options: {
      ...opts,
      ...(opts.projections ? { projections: oriented.map((o, i) => orientedMaps(opts.projections?.[i], !!o?.swapped)) } : {}),
      float32: true,
      storedFrom: paths.flatMap((path, i) => own[i].map(() => path.origin)),
    },
  };
}
