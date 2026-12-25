/** A boolean group's path, from its children: see `booleanGroup.ts`. */
import type { Path } from '@weasel-js/geom';
import { booleanOfPaths, type BooleanShapeOp } from '../geometry/booleanOfPaths';
import { derivedPartsOf } from './derivedParts';
import type { DerivedDep } from './nodeFnTypes';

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

// The painters own outlines and sit above `core/`, so they hand the reader
// down when they load; until then only a derived path counts.
let outlineOf: DepOutline = (dep) => dep.path;

/** @internal Installed by the painter registry (`canvas/NodeShape`). */
export function setDepOutlineReader(read: DepOutline): void {
  outlineOf = read;
}

/** The clip a dependency imposes on its children in world coordinates, or `null` for none. */
export type DepClip = (dep: DerivedDep<unknown>) => Path | null;

// Clips are read by the canvas layer (`canvas/ownClip`), which installs this when it loads.
let clipOf: DepClip = () => null;

/** @internal Installed by `canvas/ownClip`. */
export function setDepClipReader(read: DepClip): void {
  clipOf = read;
}

/** @internal The clip `dep` shows its children through, as a group operand is cut to it; `null` for none. */
export function depClipOf(dep: DerivedDep<unknown>): Path | null {
  return clipOf(dep);
}

/**
 * `dep`'s outline as one operand: a group's is the union of everything shown inside it, cut to its own clip.
 * A group whose clip shows none of it is an operand with an empty region; `null` is for one with no outline.
 */
export function operandOf(dep: DerivedDep<unknown>): Path | null {
  if (dep.node.kind !== 'group') return outlineOf(dep);
  const inside = outlinesOf(dep.children ?? []);
  const shown = inside.length <= 1 ? inside[0] ?? null : booleanOfPaths('union', inside);
  if (shown === null) return null;
  const clip = clipOf(dep);
  if (clip === null) return shown;
  return booleanOfPaths('intersect', [shown, clip]);
}

function outlinesOf(deps: readonly (DerivedDep<unknown> | undefined)[]): Path[] {
  const paths: Path[] = [];
  for (const dep of deps) {
    if (dep === undefined || dep.node.hidden === true) continue;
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
