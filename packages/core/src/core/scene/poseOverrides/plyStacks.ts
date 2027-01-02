/**
 * Each node's plies of overrides, kept in the order their writers claimed
 * the node, and the path a stack shows.
 */
import { samePolygon, type Path, type Rect } from '@weasel-js/geom';
import { carryBoxPath } from '../derived/depFrame';
import { derivedPartsOf } from '../derived/derivedParts';
import type { PoseOverride } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** {@link createPlyStacks}'s handle. */
export interface PlyStacks<Entry> {
  /** Per node, its plies bottom first. */
  readonly plies: ReadonlyMap<NodeId, readonly Entry[]>;
  /** Install `entry` on `id`: on top, or where it stood when a full drop took it off. An
   *  installed entry moves to the top. */
  claim(id: NodeId, entry: Entry): void;
  /** Take `entry` off `id` and forget where it stood. Whether it was installed. */
  release(id: NodeId, entry: Entry): boolean;
  /** Take every ply off `id`, each keeping its place for when its writer reinstalls it.
   *  Whether the node had any. */
  drop(id: NodeId): boolean;
  /** {@link PlyStacks.drop} for every node. */
  dropAll(): void;
  /** The deepest stack, and at least 1. */
  depth(): number;
}

/** Empty stacks. */
export function createPlyStacks<Entry extends object>(): PlyStacks<Entry> {
  const plies = new Map<NodeId, Entry[]>();
  /** Claims outlive a full drop, so reinstalling an entry puts it back in place on that node. */
  const claims = new WeakMap<Entry, Map<NodeId, number>>();
  let claimed = 0;
  /** How many nodes hold each number of plies. */
  const sizes: number[] = [];
  let deepest = 0;

  const resized = (from: number, to: number): void => {
    if (from > 0) sizes[from]!--;
    if (to > 0) sizes[to] = (sizes[to] ?? 0) + 1;
    if (to > deepest) deepest = to;
    while (deepest > 0 && (sizes[deepest] ?? 0) === 0) deepest--;
  };

  return {
    plies,
    claim(id, entry) {
      let stack = plies.get(id);
      if (stack === undefined) plies.set(id, stack = []);
      const at = stack.indexOf(entry);
      if (at >= 0) stack.splice(at, 1);
      let entryClaims = claims.get(entry);
      if (entryClaims === undefined) claims.set(entry, entryClaims = new Map());
      let claim = at >= 0 ? undefined : entryClaims.get(id);
      if (claim === undefined) entryClaims.set(id, claim = ++claimed);
      let i = stack.length;
      while (i > 0 && claims.get(stack[i - 1]!)!.get(id)! > claim) i--;
      stack.splice(i, 0, entry);
      if (at < 0) resized(stack.length - 1, stack.length);
    },
    release(id, entry) {
      const stack = plies.get(id);
      const at = stack?.indexOf(entry) ?? -1;
      claims.get(entry)?.delete(id);
      if (stack === undefined || at < 0) return false;
      stack.splice(at, 1);
      resized(stack.length + 1, stack.length);
      if (stack.length === 0) plies.delete(id);
      return true;
    },
    drop(id) {
      const stack = plies.get(id);
      if (stack === undefined) return false;
      plies.delete(id);
      resized(stack.length, 0);
      return true;
    },
    dropAll() {
      plies.clear();
      sizes.length = 0;
      deepest = 0;
    },
    depth: () => Math.max(deepest, 1),
  };
}


const boxOf = (pose: unknown): Rect | null => {
  const p = pose as Partial<Rect> | null;
  return p !== null && typeof p === 'object' && typeof p.x === 'number' && typeof p.y === 'number'
    && typeof p.width === 'number' && typeof p.height === 'number'
    ? p as Rect : null;
};

const sameBox = (a: Rect, b: Rect): boolean => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** A carried path and what it was carried from and to, so a stack whose poses hold still shows one path. */
export interface CarriedPath {
  source: Path;
  from: Rect;
  to: Rect;
  path: Path;
  /** Set by a commit, which may publish an in-place edit of `source`: the next read carries it again. */
  stale: boolean;
}

/** Whether two carries of one source draw alike. Parts hold paint a caller may edit in place, so a path with parts
 *  never counts as unchanged. */
function sameCarry(a: Path, b: Path): boolean {
  if (derivedPartsOf(b) !== undefined) return false;
  if (a.kind === 'rect') return b.kind === 'rect' && sameBox(a, b);
  return b.kind === 'polygon' && samePolygon(a, b);
}

/**
 * The path `stack` shows, folded to `pose`: the topmost ply's path, in the box of the pose
 * that ply gives beside it, carried to `pose` where a ply above gives another. A path given
 * with no pose of its own is drawn where it is. `held` keeps the last carry.
 */
export function plyPath<TPose, TData>(
  stack: readonly PoseOverride<TPose, TData>[],
  pose: TPose | undefined,
  held: { carried?: CarriedPath },
): Path | undefined {
  for (let k = stack.length - 1; k >= 0; k--) {
    const ply = stack[k]!;
    if (ply.path === undefined) continue;
    const from = boxOf(ply.pose);
    const to = boxOf(pose);
    if (from === null || to === null || sameBox(from, to)) return ply.path;
    const last = held.carried;
    const holds = last !== undefined && last.source === ply.path && sameBox(last.from, from) && sameBox(last.to, to);
    if (holds && !last.stale) return last.path;
    const carried = carryBoxPath(ply.path, from, to);
    const path = holds && sameCarry(last.path, carried) ? last.path : carried;
    held.carried = { source: ply.path, from: { ...from }, to: { ...to }, path, stale: false };
    return path;
  }
  return undefined;
}
