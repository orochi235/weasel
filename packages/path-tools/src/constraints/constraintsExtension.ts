/**
 * Path constraints in path edit: their marks on the open path, a click
 * selecting one, Delete removing it, and every edit finished so they hold —
 * a whole-node transform too, for the links tying the nodes it moves.
 */
import { laidOver, PATH_TOOL_COLORS } from '../chromeColors';
import {
  PATH_Z, fillsOpenSubpaths, pathAnchorPoints, pathContainsPoint, segmentBetween, solvePathConstraints, unsatisfiedPathConstraints, worldCoords,
  type ConstraintPoint, type PathConstraint, type PolygonPath,
} from '@weasel-js/geom';
import { resolveFill } from '@weasel-js/paint';
import type {
  EditableShape, EditAnchorsDep, FinishedPathEdit, PathEditExtension, PathEditFinishCtx, PathEditTarget,
} from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';
import { finishLinkedEdit, finishLinkedTransform, registerConstraintLinkShape } from './constraintLinks';
import { constraintGlyphs, constraintMarkAt, type ConstraintGlyphStyle } from './constraintGlyphs';
import { pointsOnScreen, type InsideTest, type MarkedShape } from './constraintMarkPlaces';
import { conflictsIn, constrainNodeEdit, constraintAxisOf, constraintsOf, solveNodeConstraints } from './pathConstraints';

/** Owner id of the constraint marks, as `EditAnchorsDep.selectedMark` names them. */
export const CONSTRAINTS_EXTENSION_ID = 'constraints';

/** Screen-pixel radius for "this click landed on a constraint mark". */
const MARK_CLICK_PX = 8;

/** The edited node's world-space polygon, or null when it has none. */
export function editedPath(dep: EditAnchorsDep): PolygonPath | null {
  const p = dep.getEditablePath(dep.editingId) as PolygonPath | undefined;
  return p?.kind === 'polygon' ? p : null;
}

/** Whether an edit through `dep` keeps constraints: the constraints extension is among those finishing it. */
export function keepsConstraints(dep: EditAnchorsDep): boolean {
  return dep.extensions?.some((ext) => ext.id === CONSTRAINTS_EXTENSION_ID) ?? false;
}

/** A list being committed in place of a node's constraints, by node id, for the extension's `finishEdit` to solve. */
const replacing = new Map<string, readonly PathConstraint[]>();

/** Run `commit`, an edit of node `id`, with `constraints` standing in for its own. */
function committingList(id: string, constraints: readonly PathConstraint[], commit: () => void): void {
  replacing.set(id, constraints);
  try {
    commit();
  } finally {
    replacing.delete(id);
  }
}

/**
 * The edit path `path` of `ctx.id`, with `constraints` as its list: moved the least that makes them hold, with the
 * nodes links reach solved alongside. When they cannot all hold, links included, `path` stays as it is and the list
 * is stored all the same, the conflict left for the marks to show.
 */
function finishedList(node: EditableShape, path: PolygonPath, constraints: readonly PathConstraint[], ctx: PathEditFinishCtx): FinishedPathEdit {
  const data = { constraints: [...constraints] };
  const axisAngle = constraintAxisOf(node);
  const solved = solvePathConstraints(path, constraints, { axisAngle });
  if (!solved.converged) return { path, data };
  const linked = finishLinkedEdit(ctx, solved.path, undefined, constraints);
  if (linked === null) return { path, data };
  const done = linked ?? { path: solved.path, others: [] };
  const holds = unsatisfiedPathConstraints([done.path], constraints, { axisAngle }).length === 0;
  return holds ? { path: done.path, data, others: done.others } : { path, data };
}

/**
 * Replace the open path's constraints with `constraints` as one history
 * entry, moving it the least that makes them all hold, and the nodes links
 * tie to it with it. When they cannot all hold the path stays as it is and
 * the list is stored all the same, the conflict left for the marks to show.
 * Clears the selected mark, since the list is renumbered. Answers the
 * indices in conflict, as `constraintConflictsOf` names them — empty when
 * every one holds — or null when the list was not stored, and the path and
 * the mark left as they were: the dep's extensions lack the constraints one,
 * or another refused the edit.
 */
export function setConstraints(dep: EditAnchorsDep, constraints: readonly PathConstraint[], label: string): number[] | null {
  // The edit path, which the selected anchors number: a representation's control path, not its drawn curve.
  const path = editedPath(dep);
  const node = dep.getNodeShape(dep.editingId);
  if (!path || !node || !keepsConstraints(dep)) return null;
  committingList(dep.editingId, constraints, () => dep.applyEdit(dep.editingId, path, label));
  if (!deepEqual(constraintsOf(dep.getNodeShape(dep.editingId)?.data), constraints)) return null;
  dep.setSelectedMark?.(null);
  const after = editedPath(dep) ?? path;
  return conflictsIn(after, constraints, constraintAxisOf(node));
}

/** The last answer per constraint list, so a frame that repaints an unchanged path asks for none. */
const conflictCache = new WeakMap<readonly PathConstraint[], { key: string; conflicts: ReadonlySet<number> }>();

/** {@link conflictsIn} for `path`, answered from the cache when the list and its anchors are as last asked. */
function conflictsOf(path: PolygonPath, constraints: readonly PathConstraint[], axisAngle: number): ReadonlySet<number> {
  const key = `${axisAngle};${path.origin?.x},${path.origin?.y};${Array.from(path.commands).join(',')};${Array.from(worldCoords(path)).join(',')}`;
  const hit = conflictCache.get(constraints);
  if (hit?.key === key) return hit.conflicts;
  const conflicts = new Set(conflictsIn(path, constraints, axisAngle));
  conflictCache.set(constraints, { key, conflicts });
  return conflicts;
}

/** The constraint selected in path edit, as an index into the open path's list, or null, as when an undo took it away. */
export function selectedConstraintOf(dep: EditAnchorsDep): number | null {
  const mark = dep.selectedMark;
  if (mark?.owner !== CONSTRAINTS_EXTENSION_ID) return null;
  return mark.index < constraintsOf(dep.getNodeShape(dep.editingId)?.data).length ? mark.index : null;
}

type ToScreen = (p: { x: number; y: number }) => { x: number; y: number };

/** Whether a screen point is inside the fill of `target`'s path, carried to the screen by `toScreen`; undefined where
 *  no subpath is closed, by itself or by the fill the node paints, and marks go by the anchors. */
function screenFillOf({ path, node }: Pick<PathEditTarget, 'path' | 'node'>, toScreen: ToScreen): InsideTest | undefined {
  const fill = (node.data as { fill?: Parameters<typeof resolveFill>[0] } | null | undefined)?.fill;
  if (!path.commands.includes(PATH_Z) && !(fillsOpenSubpaths(path) && resolveFill(fill))) return undefined;
  const world = worldCoords(path);
  const coords = new Float32Array(world.length);
  for (let k = 0; k < world.length; k += 2) {
    const s = toScreen({ x: world[k], y: world[k + 1] });
    coords[k] = s.x;
    coords[k + 1] = s.y;
  }
  const shown: PolygonPath = { kind: 'polygon', commands: path.commands, coords, fillRule: path.fillRule, openFill: path.openFill };
  return (p) => pathContainsPoint(shown, p.x, p.y);
}

/** What the marks on `target` are laid out by: drawing and picking read the same. */
function markedOn(target: Pick<PathEditTarget, 'path' | 'node'>, toScreen: ToScreen): { points: ConstraintPoint[]; shape: MarkedShape } {
  const contains = screenFillOf(target, toScreen);
  return {
    points: pointsOnScreen(pathAnchorPoints(target.path), toScreen),
    shape: { segment: (a, b) => segmentBetween(target.path, a, b), ...(contains ? { contains } : {}) },
  };
}

/** The constraints extension, its marks drawn in `style`'s colors, and the theme's for one it leaves out. */
export function createConstraintsExtension(style: Partial<ConstraintGlyphStyle> = {}): PathEditExtension {
  registerConstraintLinkShape();
  return {
    id: CONSTRAINTS_EXTENSION_ID,
    marks(ctx) {
      const constraints = constraintsOf(ctx.node.data);
      if (constraints.length === 0) return [];
      const colors = laidOver<ConstraintGlyphStyle>({
        stroke: ctx.color(PATH_TOOL_COLORS.constraint), conflictStroke: ctx.color(PATH_TOOL_COLORS.constraintConflict),
      }, style);
      const conflicts = conflictsOf(ctx.path, constraints, constraintAxisOf(ctx.node));
      const { points, shape } = markedOn(ctx, ctx.toScreen);
      return constraintGlyphs(points, constraints, conflicts, colors, ctx.selected, shape);
    },
    markAt(target, toScreen, screen) {
      const constraints = constraintsOf(target.node.data);
      if (constraints.length === 0) return -1;
      const { points, shape } = markedOn(target, toScreen);
      return constraintMarkAt(points, constraints, screen, MARK_CLICK_PX, shape);
    },
    markIdentity: (node, index) => constraintsOf(node.data)[index],
    deleteMark(target, index, store, edit) {
      const current = constraintsOf(target.node.data);
      if (index >= current.length) return;
      const kept = current.filter((_, i) => i !== index);
      if (edit) {
        committingList(target.id, kept, () => edit(target.path, 'Delete constraint'));
        return;
      }
      const solved = solveNodeConstraints(target.node, kept, target.path);
      if (solved) store(target.id, solved.path, 'Delete constraint', { constraints: kept });
    },
    finishEdit(node, worldPath, origins, ctx) {
      const replaced = ctx && replacing.get(ctx.id);
      if (replaced) return finishedList(node, worldPath, replaced, ctx!);
      const linked = ctx ? finishLinkedEdit(ctx, worldPath, origins) : undefined;
      if (linked === null) return null;
      if (linked) {
        return linked.constraints === constraintsOf(node.data)
          ? { path: linked.path, others: linked.others }
          : { path: linked.path, data: { constraints: linked.constraints }, others: linked.others };
      }
      const done = constrainNodeEdit(node, worldPath, origins, ctx ? ctx.path(ctx.id) : undefined);
      if (!done) return null;
      return done.constraints === constraintsOf(node.data)
        ? { path: done.path }
        : { path: done.path, data: { constraints: done.constraints } };
    },
    finishTransform: finishLinkedTransform,
  };
}
