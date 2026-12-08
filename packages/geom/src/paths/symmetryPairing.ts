/**
 * Which anchor of a path each anchor lands on under a transform, and whether the
 * path runs the other way through it there: the search behind `anchorSymmetry`.
 */
import { transformPoint, type Affine } from '../affine';
import { anchorAt, anchorCount, type AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { cornerShapeK } from './cornerShape';
import type { CornerSpec } from './cornerSpec';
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

/** Flat index of the anchor before `flat` along its subpath, or -1 at an open start. */
function prevFlat(set: AnchorSet, flat: number): number {
  let start = 0;
  for (let sub = 0; sub < set.anchors.length; sub++) {
    const len = set.anchors[sub].length;
    if (flat < start + len) {
      if (flat > start) return flat - 1;
      return set.closed[sub] ? start + len - 1 : -1;
    }
    start += len;
  }
  return -1;
}

/** Whether the corner cut at `a` lands on the one cut at `b` under `m`: the
 *  same shape, its setback scaled as `m` scales lengths. A zero radius cuts nothing. */
function cornerLands(m: Affine, a: CornerSpec | undefined, b: CornerSpec | undefined, tol: number): boolean {
  const ca = a && a.radius > 0 ? a : undefined;
  const cb = b && b.radius > 0 ? b : undefined;
  if (!ca || !cb) return ca === cb;
  const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  return cornerShapeK(ca.shape) === cornerShapeK(cb.shape) && Math.abs(ca.radius * scale - cb.radius) <= tol;
}

/** Whether `a`'s handles land on `b`'s under `m`, side for side or, with `flip`, swapped. */
function handlesLand(m: Affine, a: PenAnchor, b: PenAnchor, flip: boolean, tol: number): boolean {
  const i = image(m, a.inHandle);
  const o = image(m, a.outHandle);
  return flip ? near(i, b.outHandle, tol) && near(o, b.inHandle, tol) : near(i, b.inHandle, tol) && near(o, b.outHandle, tol);
}

/** Whether `a`, its point landing at `at`, can land on `b` under `m`: its point, its corner, and its handles one way or the other. */
function canLand(m: Affine, a: PenAnchor, at: Point, b: PenAnchor, tol: number): boolean {
  return near(at, b, tol) && cornerLands(m, a.corner, b.corner, tol)
    && (handlesLand(m, a, b, false, tol) || handlesLand(m, a, b, true, tol));
}

/** How the segment from `i` to the anchor after it lands under `m`, given each end's partner:
 *  along the partners' segment the same way, the other way, or both. Null when `i` starts no segment. */
function segmentLanding(
  set: AnchorSet, m: Affine, partners: readonly number[], i: number, tol: number,
): { forward: boolean; backward: boolean } | null {
  const n = nextFlat(set, i);
  if (n < 0) return null;
  const a = anchorAt(set, i)!, b = anchorAt(set, n)!;
  const pa = anchorAt(set, partners[i])!, pb = anchorAt(set, partners[n])!;
  const out = image(m, a.outHandle), into = image(m, b.inHandle);
  return {
    forward: nextFlat(set, partners[i]) === partners[n] && near(out, pa.outHandle, tol) && near(into, pb.inHandle, tol),
    backward: nextFlat(set, partners[n]) === partners[i] && near(out, pa.inHandle, tol) && near(into, pb.outHandle, tol),
  };
}

/**
 * Each anchor's flip, read from how its segments land: one that lands only the other way
 * along its image means the path runs backward through both its ends. An anchor whose
 * segments land both ways, or that has none, falls back to its own handles, side for side
 * first. Null when its segments disagree or its handles do not land the way they say.
 */
function flipsOf(set: AnchorSet, m: Affine, partners: readonly number[], tol: number): boolean[] | null {
  const votes: (boolean | undefined)[] = [];
  const vote = (i: number, flip: boolean): boolean => {
    if (votes[i] === !flip) return false;
    votes[i] = flip;
    return true;
  };
  for (let i = 0; i < partners.length; i++) {
    const how = segmentLanding(set, m, partners, i, tol);
    if (!how || how.forward === how.backward) continue;
    const n = nextFlat(set, i);
    if (!vote(i, how.backward) || !vote(n, how.backward)) return null;
  }
  const flips: boolean[] = [];
  for (let i = 0; i < partners.length; i++) {
    const a = anchorAt(set, i)!, b = anchorAt(set, partners[i])!;
    const flip = votes[i] ?? !handlesLand(m, a, b, false, tol);
    if (!handlesLand(m, a, b, flip, tol)) return null;
    flips.push(flip);
  }
  return flips;
}

/**
 * A pairing that makes `set` its own image under `m`, or null when there is none: each
 * anchor lands on a distinct anchor, and every segment on a segment. Where several anchors
 * sit at one image, as where subpaths meet, the search backs up and tries the next.
 */
export function pairAnchors(set: AnchorSet, m: Affine, tol: number): { partners: number[]; flips: boolean[] } | null {
  const n = anchorCount(set);
  const flat = set.anchors.flat();
  const candidates: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = flat[i];
    const at = image(m, a);
    const found: number[] = [];
    for (let j = 0; j < n; j++) if (canLand(m, a, at, flat[j], tol)) found.push(j);
    if (found.length === 0) return null;
    candidates.push(found);
  }
  const partners: number[] = new Array<number>(n).fill(-1);
  const taken = new Set<number>();
  const lands = (i: number): boolean => {
    const how = segmentLanding(set, m, partners, i, tol);
    return !how || how.forward || how.backward;
  };
  // Each segment is checked once both its ends are paired; anchors are paired in flat order.
  const fits = (i: number): boolean => {
    const next = nextFlat(set, i);
    const prev = prevFlat(set, i);
    return (next < 0 || partners[next] < 0 || lands(i)) && (prev < 0 || partners[prev] < 0 || lands(prev));
  };
  // Depth-first over `tried[i]`, the candidate of `i` to try next, without recursion: a path can hold more anchors than the stack.
  const tried = new Array<number>(n).fill(0);
  let i = 0;
  while (i >= 0) {
    if (i === n) {
      const flips = flipsOf(set, m, partners, tol);
      if (flips) return { partners, flips };
      i--;
    }
    if (partners[i] >= 0) {
      taken.delete(partners[i]);
      partners[i] = -1;
    }
    let placed = false;
    while (!placed && tried[i] < candidates[i].length) {
      const j = candidates[i][tried[i]++];
      if (taken.has(j)) continue;
      partners[i] = j;
      if (fits(i)) placed = true;
      else partners[i] = -1;
    }
    if (placed) {
      taken.add(partners[i]);
      i++;
    } else {
      tried[i] = 0;
      i--;
    }
  }
  return null;
}
