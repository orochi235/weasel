/**
 * A node's path constraints: kept as `data.constraints`, numbered by the
 * anchors of its editable polygon, and solved in the frame that polygon is
 * drawn in, so `horizontal` on a rotated `data.path` node turns with it.
 */
import {
  conflictingConstraints,
  constrainPathEdit,
  pathAnchorPoints,
  solvePathConstraints,
  unsatisfiedPathConstraints,
  type PathConstraint,
  type PointOrigin,
  type PolygonPath,
} from '@weasel-js/geom';
import {
  classifyPathStorage, pathEditPathOf, resolveEditablePathOf, type EditableShape, type PathEditExtension,
} from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';

const NONE: readonly PathConstraint[] = [];

/** The constraints a node's data holds, or none. */
export function constraintsOf(data: unknown): readonly PathConstraint[] {
  const list = (data as { constraints?: unknown } | null | undefined)?.constraints;
  return Array.isArray(list) ? (list as PathConstraint[]) : NONE;
}

/** Radians the frame `horizontal` and `vertical` read is turned from the world's: a `data.path` node's rotation. */
export function constraintAxisOf(node: EditableShape | null | undefined): number {
  const storage = classifyPathStorage(node);
  return storage?.kind === 'data' ? (storage.pose as { rotation?: number }).rotation ?? 0 : 0;
}

/**
 * Indices of `constraints` in conflict over `path`'s anchors: those that do
 * not hold, and with them every member of a minimal set that cannot all hold
 * together (`conflictingConstraints`): drop any member and the rest can. Sorted.
 */
export function conflictsIn(path: PolygonPath, constraints: readonly PathConstraint[], axisAngle: number): number[] {
  const failing = unsatisfiedPathConstraints([path], constraints, { axisAngle });
  if (failing.length === 0) return [];
  const set = new Set([...failing, ...conflictingConstraints(pathAnchorPoints(path), constraints, { axisAngle })]);
  return [...set].sort((a, b) => a - b);
}

/**
 * Indices of `node`'s constraints that do not hold in its committed path, and
 * the others each conflict needs: every member of a minimal set that cannot
 * all hold, one where dropping any member lets the rest hold. The path is the one path edit shows through `extensions`, whose
 * anchors the constraints number: a spiro's control points where the spiro
 * extension is among them. Edits leave the ones that do not hold out of the solve, and so
 * does a whole-shape transform — resize, rotate, flip — which carries the
 * list unchanged: a constraint the transform breaks, such as a set length
 * under a scale or an equal length under a non-uniform one, is reported here
 * rather than solved back.
 */
export function constraintConflictsOf(
  node: EditableShape | null | undefined,
  extensions: readonly PathEditExtension[] = [],
): number[] {
  const constraints = constraintsOf(node?.data);
  const path = constraints.length > 0 ? pathEditPathOf(node, extensions) : null;
  if (!path) return [];
  return conflictsIn(path, constraints, constraintAxisOf(node));
}

/** What an edit of a constrained node commits: its path, and its constraints renumbered for it. */
export interface ConstrainedNodeEdit {
  path: PolygonPath;
  constraints: readonly PathConstraint[];
}

/**
 * `worldPath`, an edit of `node`'s committed path, finished so the node's
 * constraints hold. Null when they cannot. A node with no constraints gets
 * `worldPath` back as it is. `before` is the path the edit was made from, as
 * path edit shows it — a representation's edit path, whose anchors the
 * constraints number; absent, the node's drawn path.
 */
export function constrainNodeEdit(
  node: EditableShape | null | undefined,
  worldPath: PolygonPath,
  origins?: readonly (PointOrigin | null)[],
  before: PolygonPath | null = resolveEditablePathOf(node),
): ConstrainedNodeEdit | null {
  const constraints = constraintsOf(node?.data);
  if (constraints.length === 0) before = null;
  if (!before) return { path: worldPath, constraints };
  const edit = constrainPathEdit(before, worldPath, constraints, { origins, axisAngle: constraintAxisOf(node) });
  if (!edit.converged) return null;
  return { path: edit.path, constraints: deepEqual(edit.constraints, constraints) ? constraints : edit.constraints };
}

/**
 * `path`, the node's path as path edit shows it (its drawn path by default),
 * moved the least that makes `constraints` hold, and the indices of those in
 * conflict in the path it answers, as {@link conflictsIn} reads them. When
 * they cannot all hold the path is `path`, unmoved.
 */
export function solveNodeConstraints(
  node: EditableShape | null | undefined,
  constraints: readonly PathConstraint[],
  path: PolygonPath | null = resolveEditablePathOf(node),
): { path: PolygonPath; conflicts: number[] } | null {
  if (!path) return null;
  const axisAngle = constraintAxisOf(node);
  const solved = solvePathConstraints(path, constraints, { axisAngle });
  if (solved.converged && unsatisfiedPathConstraints([solved.path], constraints, { axisAngle }).length === 0) {
    return { path: solved.path, conflicts: [] };
  }
  return { path, conflicts: conflictsIn(path, constraints, axisAngle) };
}
