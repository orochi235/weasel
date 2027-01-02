/**
 * Which anchor of a path each anchor lands on under a transform, and whether the
 * path runs the other way through it there: the search behind `anchorSymmetry`.
 */
import { multiply, transformPoint, type Affine } from '../affine';
import type { AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { paramAtLength, pointAt, segLength, type Seg } from './cornerSegments';
import { cornerShapeK } from './cornerShape';
import type { Point } from './cubicMath';
import { reciprocalMatching } from './reciprocalMatching';
import { cornerTrims } from './refitCorners';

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
  const at = a.trims?.[i], bt = b.trims?.[j];
  const ac = at ? cornerCuts(a, i, at) : undefined;
  const bc = bt ? cornerCuts(b, j, bt) : undefined;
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
  trims: readonly number[] | undefined;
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
      const closed = set.closed[sub];
      const trims = anchors.some((a) => (a.corner?.radius ?? 0) > 0) ? cornerTrims(anchors, closed).trim : undefined;
      out.push({ first, closed, anchors, landed, trims });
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
function alignmentOf(
  m: Affine, a: Subpath, b: Subpath, tol: number, accepts: (how: Alignment) => boolean = () => true,
): Alignment | null {
  const n = a.anchors.length;
  if (b.anchors.length !== n || a.closed !== b.closed) return null;
  // An open subpath lands end on end.
  const offsets = a.closed ? n : 1;
  for (let k = 0; k < offsets; k++) {
    const backwardLower = partnerOf({ offset: k, flip: true }, 1, n) < partnerOf({ offset: k, flip: false }, 1, n);
    for (const flip of a.closed && backwardLower ? [true, false] : [false, true]) {
      const how = { offset: !a.closed && flip ? n - 1 : k, flip };
      if (accepts(how) && lands(m, a, b, how, tol)) return how;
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

function inverse(how: Alignment, n: number): Alignment {
  return how.flip ? how : { offset: (n - how.offset) % n, flip: false };
}

function involution(m: Affine): boolean {
  const square = multiply(m, m);
  const [a, b, c, d, x, y] = m;
  const linear = 16 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) ** 2;
  const translation = 16 * Number.EPSILON * Math.max(1, Math.abs(a * x), Math.abs(c * y), Math.abs(b * x), Math.abs(d * y), Math.abs(x), Math.abs(y));
  return Math.abs(square[0] - 1) <= linear && Math.abs(square[1]) <= linear
    && Math.abs(square[2]) <= linear && Math.abs(square[3] - 1) <= linear
    && Math.abs(square[4]) <= translation && Math.abs(square[5]) <= translation;
}

function reciprocalWays(
  m: Affine, subpaths: readonly Subpath[], ways: readonly Map<number, Alignment>[], tol: number,
): { targets: number[]; ways: Map<number, Alignment>[] } | null {
  const paired = ways.map(() => new Map<number, Alignment>());
  for (let i = 0; i < subpaths.length; i++) {
    const a = subpaths[i], n = a.anchors.length;
    for (const j of ways[i].keys()) {
      if (j < i || !ways[j].has(i)) continue;
      const b = subpaths[j];
      const how = alignmentOf(m, a, b, tol, (candidate) => {
        const back = inverse(candidate, n);
        return i === j ? back.offset === candidate.offset : lands(m, b, a, back, tol);
      });
      if (!how) continue;
      paired[i].set(j, how);
      paired[j].set(i, inverse(how, n));
    }
  }
  const targets = reciprocalMatching(
    paired.map((row, i) => [...row.keys()].filter((j) => j !== i)),
    paired.map((row, i) => row.has(i)),
  );
  return targets ? { targets, ways: paired } : null;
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
  const reciprocalRequired = involution(m);
  const reciprocal = reciprocalRequired ? reciprocalWays(m, subpaths, ways, tol) : null;
  if (reciprocalRequired && !reciprocal) return null;
  const targets = reciprocal?.targets ?? assignDistinct(ways.map((onto) => [...onto.keys()]));
  if (!targets) return null;
  const partners: number[] = [];
  const flips: boolean[] = [];
  subpaths.forEach((a, k) => {
    const how = (reciprocal?.ways ?? ways)[k].get(targets[k])!;
    const n = a.anchors.length;
    for (let i = 0; i < n; i++) {
      partners.push(subpaths[targets[k]].first + partnerOf(how, i, n));
      flips.push(how.flip);
    }
  });
  return { partners, flips };
}
