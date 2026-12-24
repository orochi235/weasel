import { anchorCount, locateAnchor, type AnchorSet } from './anchorEdits';
import { isAnchorSmooth, type PenAnchor } from './anchors';

type Point = { x: number; y: number };

/** Passes over the anchors before giving up on settling. Each anchor's fix
 *  moves its neighbors' curvature a little, so a few passes are needed. */
const MAX_PASSES = 64;
/** A pass that moves no handle further than this fraction of its length has
 *  settled. */
const SETTLED = 1e-12;
/** An anchor whose own fix would change its handles by no more than this
 *  fraction of their length is fair already. */
const UNCHANGED = 1e-4;
/** The most storing a coordinate in single precision moves it, as a share of its size. */
const ROUNDING = 2 ** -24;

/**
 * Make each smooth anchor at `flatIndexes` curvature-continuous: the curve
 * bends as tightly just after the anchor as just before it, so it shows no
 * kink in its curvature there. Only handle lengths change — each handle keeps
 * its direction, so the anchor stays smooth and the tangent stays put — and
 * the product of the two lengths is kept, so the anchor's pull on the curve
 * stays about as strong.
 *
 * Absent `flatIndexes`, every anchor in the set. Moving one anchor's handles
 * changes the curvature at its neighbors, so the fixes are repeated until
 * they settle.
 *
 * Skipped, because lengths alone cannot do it: a corner, an anchor missing a
 * handle, an end of an open subpath, and an anchor the curve bends opposite
 * ways either side of, or straight through on one side.
 *
 * Returns false, changing nothing, when each of the anchors is even already: off
 * by no more than a ten-thousandth of a handle's length, or by no more than
 * storing the path in single precision could account for.
 */
export function fairAnchors(set: AnchorSet, flatIndexes?: Iterable<number>): boolean {
  const targets = flatIndexes
    ? [...new Set(flatIndexes)]
    : Array.from({ length: anchorCount(set) }, (_, i) => i);
  const located = targets
    .map((flat) => locateAnchor(set, flat))
    .filter((loc): loc is { sub: number; idx: number } => loc !== null);
  if (!located.some(({ sub, idx }) => isUnfair(set, sub, idx))) return false;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let moved = 0;
    for (const { sub, idx } of located) moved = Math.max(moved, fairOne(set, sub, idx));
    if (moved <= SETTLED) break;
  }
  return true;
}

/** Whether the curvature either side of an anchor differs by more than rounding its stored points could explain. */
function isUnfair(set: AnchorSet, sub: number, idx: number): boolean {
  const s = solve(set, sub, idx);
  return s !== null && s.moved > Math.max(UNCHANGED, roundingShare(s, set.origin));
}

/** The largest share of its length a handle of a fair anchor can appear to need, from every point the solve reads
 *  being stored in single precision relative to `origin`. The new lengths go as `√(hIn·hOut)·(dIn/dOut)^±¼`. */
function roundingShare({ a, sides }: Solve, origin: Point = { x: 0, y: 0 }): number {
  const off = (p: Point) => ROUNDING * Math.hypot(p.x - origin.x, p.y - origin.y);
  const share = (error: number, of: number) => (error < of ? error / (of - error) : Infinity);
  let total = 0;
  for (const { handle, far, h, d } of sides) {
    const eh = off(a) + off(handle);
    // The tangent line passes through the anchor and tilts with the handle's error, more the farther out it is read.
    const ed = off(a) + off(far) + (eh / h) * Math.hypot(far.x - a.x, far.y - a.y);
    total += share(eh, h) / 2 + share(ed, Math.abs(d)) / 4;
  }
  return total;
}

/** One side of an anchor: its handle, that handle's length and unit direction of travel, and the far control of the
 *  segment there with its signed distance off the tangent. */
interface Side { handle: Point; far: Point; h: number; u: Point; d: number }

/** An anchor's two sides, in then out, the handle lengths that even out its curvature, and the larger change of the
 *  two as a share of its handle. */
interface Solve { a: PenAnchor; sides: [Side, Side]; lengths: [number, number]; moved: number }

/** The fix for one anchor, or null where handle lengths alone cannot make one. */
function solve(set: AnchorSet, sub: number, idx: number): Solve | null {
  const anchors = set.anchors[sub];
  const n = anchors.length;
  if (n < 2 || (!set.closed[sub] && (idx === 0 || idx === n - 1))) return null;
  const a = anchors[idx];
  if (!isAnchorSmooth(a)) return null;
  const prev = anchors[(idx - 1 + n) % n];
  const next = anchors[(idx + 1) % n];
  const sideOf = (handle: Point, far: Point, sign: 1 | -1): Side => {
    const h = Math.hypot(handle.x - a.x, handle.y - a.y);
    const u = { x: (sign * (handle.x - a.x)) / h, y: (sign * (handle.y - a.y)) / h };
    return { handle, far, h, u, d: offTangent(a, u, far) };
  };
  const into = sideOf(a.inHandle!, prev.outHandle ?? prev, -1);
  const out = sideOf(a.outHandle!, next.inHandle ?? next, 1);
  // Curvature at the anchor is 2/3 · d / h².
  if (into.d === 0 || out.d === 0 || Math.sign(into.d) !== Math.sign(out.d)) return null;
  const ratio = Math.sqrt(into.d / out.d);
  const product = into.h * out.h;
  const lengths: [number, number] = [Math.sqrt(product * ratio), Math.sqrt(product / ratio)];
  const moved = Math.max(Math.abs(lengths[0] - into.h) / into.h, Math.abs(lengths[1] - out.h) / out.h);
  return { a, sides: [into, out], lengths, moved };
}

/** Fair one anchor; returns how far its handles moved, relative to
 *  their lengths. */
function fairOne(set: AnchorSet, sub: number, idx: number): number {
  const s = solve(set, sub, idx);
  if (!s || s.moved <= SETTLED) return 0;
  s.a.inHandle = along(s.a, s.sides[0].u, -s.lengths[0]);
  s.a.outHandle = along(s.a, s.sides[1].u, s.lengths[1]);
  return s.moved;
}

/** Signed distance of `p` from the line through `a` along unit `u`. */
function offTangent(a: PenAnchor, u: Point, p: Point): number {
  const d = u.x * (p.y - a.y) - u.y * (p.x - a.x);
  return Math.abs(d) < 1e-12 ? 0 : d;
}

function along(a: PenAnchor, u: Point, len: number): Point {
  return { x: a.x + u.x * len, y: a.y + u.y * len };
}
