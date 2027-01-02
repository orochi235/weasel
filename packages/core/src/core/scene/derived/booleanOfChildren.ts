/** A boolean group's path, from its children: see `booleanGroup.ts`. */
import { invert, multiply, pathThroughPoseFrame, type Path } from '@weasel-js/geom';
import { clipPathOutline } from '@weasel-js/geom/booleans';
import { isRectPose } from '../../geometry/autoPoseDescriptor';
import { booleanOfPaths, type BooleanShapeOp } from '../../geometry/booleanOfPaths';
import { boxPath, builtInOutline } from './builtInOutlines';
import { carryPathBy } from './depFrame';
import { DRAWS_CHILDREN, DRAWS_SELF, drawnParts } from '../nodeFields/drawnParts';
import { ownCopiesOf } from '../nodeFields/ownCopies';
import { nodeMemo } from '../nodeState/nodeMemo';
import type { ClipFromPoseFn, NodeClip } from '../types';
import { derivedPartsOf } from './derivedParts';
import type { DerivedDep } from '../nodeFields/nodeFnTypes';

/** Registry key for {@link booleanOfChildren}. */
export const BOOLEAN_OF_CHILDREN = 'kit:booleanOfChildren';

const OPS: ReadonlySet<string> = new Set<BooleanShapeOp>(['union', 'intersect', 'subtract', 'exclude']);

/** The operation a boolean group's `data.boolean` names; union when it names none. */
export function booleanOpOf(data: unknown): BooleanShapeOp {
  const op = (data as { boolean?: unknown } | null | undefined)?.boolean;
  return typeof op === 'string' && OPS.has(op) ? (op as BooleanShapeOp) : 'union';
}

/** A dependency's outline in world coordinates, or `null` for one with none. */
export type DepOutline = (dep: DerivedDep<unknown>) => Path | null;

// The built-in painters' outlines, which every host derives the same way. The painter registry
// (`canvas/shapeTrait/NodeShape`) installs a reader over this when it loads, which adds an app's own painters.
let outlineOf: DepOutline = (dep) => dep.path ?? builtInOutline(dep.node, dep.pose, null);

/** @internal Installed by the painter registry (`canvas/shapeTrait/NodeShape`). */
export function setDepOutlineReader(read: DepOutline): void {
  outlineOf = read;
}

/** What a node's own clip is read from: its `clipFromPose`, else its `clip`. */
export interface ClipBearing<TPose> {
  clipFromPose?: ClipFromPoseFn<TPose>;
  clip?: NodeClip;
}

/**
 * The clip a node imposes on its children, or null for none: its `clipFromPose` when it has one, else for
 * `clip: 'outline'` its outline, from `outline`, or for a rect-posed group with none its box. The one rule both a
 * boolean group's operands and the canvas (`ownClipOf`) read clips by.
 */
export function ownClipBy<TPose>(
  node: ClipBearing<TPose> & { kind?: string; data?: unknown },
  pose: TPose,
  outline: () => Path | null,
): Path | null {
  if (typeof node.clipFromPose === 'function') return node.clipFromPose(pose);
  if (node.clip !== 'outline') return null;
  return clipOutlineBy(node, pose, outline);
}

/** What `clip: 'outline'` clips to: `outline()`, else for a rect-posed group its box, else `null`. */
export function clipOutlineBy<TPose>(node: { kind?: string; data?: unknown }, pose: TPose, outline: () => Path | null): Path | null {
  const own = outline();
  if (own !== null || node.kind !== 'group' || !isRectPose(pose)) return own;
  return nodeMemo(node, 'shape:group-box-clip', pose, () => pathThroughPoseFrame(boxPath(pose), pose));
}

/** @internal The clip `dep` shows its children through, as a group operand is cut to it; `null` for none. */
export function depClipOf(dep: DerivedDep<unknown>): Path | null {
  return ownClipBy(dep.node as ClipBearing<unknown> & { kind?: string }, dep.pose, () => outlineOf(dep));
}

const union = (paths: Path[]): Path | null =>
  paths.length <= 1 ? paths[0] ?? null : booleanOfPaths('union', paths);

function unionParts(paths: Path[]): Path[] {
  const path = union(paths);
  return path === null ? [] : [path];
}

function shownOutlines(dep: DerivedDep<unknown>, combine: (paths: Path[]) => Path[]): Path[] {
  const parts = drawnParts(dep.node, dep.layerVisible ?? true);
  const own = (parts & DRAWS_SELF) === 0 ? null : outlineOf(dep);
  const shown = own === null ? [] : [own];
  if ((parts & DRAWS_CHILDREN) === 0) return shown;

  const inside = combine((dep.children ?? []).flatMap((child) => child === undefined ? [] : shownOutlines(child, combine)));
  if (inside.length === 0) return shown;
  const clip = depClipOf(dep);
  const clipped = clip === null ? inside : inside.map((path) => clipPathOutline(path, clip));
  for (const path of clipped) shown.push(path);
  appendCopies(dep, clipped, shown);
  return shown;
}

function appendCopies(dep: DerivedDep<unknown>, paths: readonly Path[], into: Path[]): void {
  if (typeof dep.node.copiesFromPose !== 'function') return;
  const fromWorld = dep.worldToFrame ?? null;
  const toWorld = fromWorld && invert(fromWorld);
  if (fromWorld && !toWorld) return;
  for (const copy of ownCopiesOf(dep.node, dep.worldPose ?? dep.pose)) {
    const inFrame = fromWorld && toWorld ? multiply(multiply(fromWorld, copy), toWorld) : copy;
    for (const path of paths) into.push(carryPathBy(path, inFrame));
  }
}

/** An operand's visible parts, individually outlined for entered-group chrome. */
export function operandParts(dep: DerivedDep<unknown>): Path[] {
  return shownOutlines(dep, (paths) => paths);
}

/** An operand's visible region, empty when a clip hides all of its outlines. */
export function operandOf(dep: DerivedDep<unknown>): Path | null {
  return union(shownOutlines(dep, unionParts));
}

function outlinesOf(deps: readonly (DerivedDep<unknown> | undefined)[]): Path[] {
  const paths: Path[] = [];
  for (const dep of deps) {
    if (dep === undefined) continue;
    const outline = operandOf(dep);
    if (outline !== null) paths.push(outline);
  }
  return paths;
}

/**
 * A boolean group's path: `data.boolean` over its children's outlines, back
 * to front, so subtract takes everything in front from the backmost child. A
 * group among them is one operand, the union of what it shows, and one whose
 * clip shows nothing is an empty operand: intersect over it is empty. A hidden
 * child is no operand. `null` when no child has an outline, which draws nothing.
 */
export function booleanOfChildren(
  node: { data?: unknown },
  deps: readonly (DerivedDep<unknown> | undefined)[],
): Path | null {
  const paths = outlinesOf(deps);
  if (paths.length === 0) return null;
  const op = booleanOpOf(node.data);
  if (paths.length === 1) {
    // A copy carries no parts, so the group paints in its own colors, not its operand's.
    const only = paths[0]!;
    return derivedPartsOf(only) === undefined ? only : { ...only };
  }
  return booleanOfPaths(op, paths);
}
