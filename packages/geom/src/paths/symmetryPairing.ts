/**
 * Which anchor of a path each anchor lands on under a transform, and whether the
 * path runs the other way through it there: the search behind `anchorSymmetry`.
 */
import { transformPoint, type Affine } from '../affine';
import type { AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { paramAtLength, pointAt, segLength, type Seg } from './cornerSegments';
import { cornerShapeK } from './cornerShape';
import type { Point } from './cubicMath';

function near(a: Point | undefined, b: Point | undefined, tol: number): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
}

export function image(m: Affine, p: Point): Point;
export function image(m: Affine, p: Point | undefined): Point | undefined;
export function image(m: Affine, p: Point | undefined): Point | undefined {
  if (!p) return undefined;
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
}

/** Flat index of the anchor after `flat` along its subpath, or -1 at an open end. */
export function nextFlat(set: AnchorSet, flat: number): number {
  let start = 0;
  for (let sub = 0; sub < set.anchors.length; sub++) {
    const len = set.anchors[sub].length;
    if (flat < start + len) {
      const idx = flat - start + 1;
      if (idx < len) return start + idx;
      return set.closed[sub] ? start : -1;
    }
    start += len;
  }
  return -1;
}

/** The setback points before and after an anchor, or no cut at an open end. */
function cornerCuts(sub: Subpath, i: number, radius: number): [Point, Point] | undefined {
  const n = sub.anchors.length;
  if (n < 2 || (!sub.closed && (i === 0 || i === n - 1))) return undefined;
  const at = sub.anchors[i], prev = sub.anchors[(i + n - 1) % n], next = sub.anchors[(i + 1) % n];
  const incoming = edge(prev, at), outgoing = edge(at, next);
  return [
    pointAt(incoming, paramAtLength(incoming, segLength(incoming) - radius)),
    pointAt(outgoing, paramAtLength(outgoing, radius)),
  ];
}

function edge(a: PenAnchor, b: PenAnchor): Seg {
  return { p0: a, c1: a.outHandle ?? a, c2: b.inHandle ?? b, p3: b, line: !a.outHandle && !b.inHandle };
}

function cornerLands(m: Affine, a: Subpath, i: number, b: Subpath, j: number, flip: boolean, tol: number): boolean {
  const ca = a.anchors[i].corner, cb = b.anchors[j].corner;
  const ac = ca && ca.radius > 0 ? cornerCuts(a, i, ca.radius) : undefined;
  const bc = cb && cb.radius > 0 ? cornerCuts(b, j, cb.radius) : undefined;
  if (!ac || !bc) return ac === bc;
  return cornerShapeK(ca!.shape) === cornerShapeK(cb!.shape)
    && near(image(m, ac[0]), bc[flip ? 1 : 0], tol)
    && near(image(m, ac[1]), bc[flip ? 0 : 1], tol);
}

/** An anchor and its handles as `m` lands them. */
interface Landed {
  at: Point;
  inHandle: Point | undefined;
  outHandle: Point | undefined;
}

/** One subpath, `first` the flat index of its first anchor. */
interface Subpath {
  first: number;
  closed: boolean;
  anchors: readonly PenAnchor[];
  landed: readonly Landed[];
}

/** How a subpath runs along the one it lands on: its first anchor on anchor `offset`, the rest following it,
 *  or with `flip` running the other way. */
interface Alignment {
  offset: number;
  flip: boolean;
}

/** The anchor of a `count`-anchor subpath that anchor `i` lands on under `how`. */
function partnerOf({ offset, flip }: Alignment, i: number, count: number): number {
  return (flip ? offset - i + count : offset + i) % count;
}

function subpathsOf(set: AnchorSet, m: Affine): Subpath[] {
  const out: Subpath[] = [];
  let first = 0;
  set.anchors.forEach((anchors, sub) => {
    if (anchors.length > 0) {
      const landed = anchors.map((a) => ({ at: image(m, a), inHandle: image(m, a.inHandle), outHandle: image(m, a.outHandle) }));
      out.push({ first, closed: set.closed[sub], anchors, landed });
    }
    first += anchors.length;
  });
  return out;
}

/** Whether every anchor of `a` lands under `how` on one of `b`: its point, its corner, and its handles, swapped where the
 *  subpath runs the other way. Every segment then lands on the segment between its ends' partners. */
function lands(m: Affine, a: Subpath, b: Subpath, how: Alignment, tol: number): boolean {
  const n = a.anchors.length;
  for (let i = 0; i < n; i++) {
    const j = partnerOf(how, i, n);
    const from = a.landed[i], to = b.anchors[j];
    if (!near(from.at, to, tol) || !cornerLands(m, a, i, b, j, how.flip, tol)) return false;
    if (!near(from.inHandle, how.flip ? to.outHandle : to.inHandle, tol)) return false;
    if (!near(from.outHandle, how.flip ? to.inHandle : to.outHandle, tol)) return false;
  }
  return true;
}

/** The way `a` lands on `b` that gives its anchors the lowest partners in turn, the same direction where the two tie, or null. */
function alignmentOf(m: Affine, a: Subpath, b: Subpath, tol: number): Alignment | null {
  const n = a.anchors.length;
  if (b.anchors.length !== n || a.closed !== b.closed) return null;
  // An open subpath lands end on end.
  const offsets = a.closed ? n : 1;
  for (let k = 0; k < offsets; k++) {
    const backwardLower = partnerOf({ offset: k, flip: true }, 1, n) < partnerOf({ offset: k, flip: false }, 1, n);
    for (const flip of a.closed && backwardLower ? [true, false] : [false, true]) {
      const how = { offset: !a.closed && flip ? n - 1 : k, flip };
      if (lands(m, a, b, how, tol)) return how;
    }
  }
  return null;
}

/**
 * A distinct target for each source, from the targets each can take, or null when there is none. A source whose targets
 * are all taken moves an earlier one on to another of its own (augmenting paths).
 */
function assignDistinct(options: readonly (readonly number[])[]): number[] | null {
  const targetOf: number[] = [];
  const sourceOf = new Map<number, number>();
  for (let source = 0; source < options.length; source++) {
    const reachedFrom = new Map<number, number>();
    const queue = [source];
    let free = -1;
    for (let q = 0; q < queue.length && free < 0; q++) {
      for (const target of options[queue[q]]) {
        if (reachedFrom.has(target)) continue;
        reachedFrom.set(target, queue[q]);
        const holder = sourceOf.get(target);
        if (holder === undefined) { free = target; break; }
        queue.push(holder);
      }
    }
    if (free < 0) return null;
    for (let target = free; ;) {
      const taker = reachedFrom.get(target)!;
      const given = targetOf[taker];
      targetOf[taker] = target;
      sourceOf.set(target, taker);
      if (taker === source) break;
      target = given;
    }
  }
  return targetOf;
}

/**
 * A pairing that makes `set` its own image under `m`, or null when there is none: each
 * anchor lands on a distinct anchor, and every segment on a segment. Neighbors land on
 * neighbors, so each subpath lands whole on one of the same length and closedness.
 */
export function pairAnchors(set: AnchorSet, m: Affine, tol: number): { partners: number[]; flips: boolean[] } | null {
  const subpaths = subpathsOf(set, m);
  const ways: Map<number, Alignment>[] = [];
  for (const a of subpaths) {
    const onto = new Map<number, Alignment>();
    subpaths.forEach((b, k) => {
      const how = alignmentOf(m, a, b, tol);
      if (how) onto.set(k, how);
    });
    if (onto.size === 0) return null;
    ways.push(onto);
  }
  const targets = assignDistinct(ways.map((onto) => [...onto.keys()]));
  if (!targets) return null;
  const partners: number[] = [];
  const flips: boolean[] = [];
  subpaths.forEach((a, k) => {
    const how = ways[k].get(targets[k])!;
    const n = a.anchors.length;
    for (let i = 0; i < n; i++) {
      partners.push(subpaths[targets[k]].first + partnerOf(how, i, n));
      flips.push(how.flip);
    }
  });
  return { partners, flips };
}
