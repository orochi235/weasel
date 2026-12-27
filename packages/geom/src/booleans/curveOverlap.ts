/** Outlines that run along each other: where a shared stretch starts and ends, and its pieces made one edge. */

import type { Point } from '../paths/cubicMath';
import { type Seg, evalSeg, nearestOnSeg } from './contourSegments';
import type { Edge } from './curveEdges';
import { lerp } from '../scalar';
import { type Rounding, type Spread, sameLine, samePoint, sum } from './rounding';

/** One end of a stretch two segments share: the parameter on each, and the point. */
export interface OverlapEnd {
  ta: number;
  tb: number;
  p: Point;
}

/** A piece of an outline: which contour of which operand it is on, and how far rounding can have moved it. */
export interface Outlined {
  outline: number;
  rounding: Rounding;
}

/**
 * How near two pieces of outline must lie to be one: as near as storing each
 * can have put them apart. One contour's own coordinates are taken as exact
 * beside each other, so a contour thinner than that never closes up on itself.
 */
export const weldOf = (a: Outlined, b: Outlined): Spread =>
  (a.outline === b.outline ? sum(a.rounding.computed, b.rounding.computed) : sum(a.rounding.stored, b.rounding.stored));

/** Whether `p` lies on `seg`, as near as `weld` says it must. */
function liesOn(seg: Seg, p: Point, weld: Spread): number | null {
  const n = nearestOnSeg(seg, p);
  return sameLine(n.x - p.x, n.y - p.y, weld) ? n.t : null;
}

/** Whether `p` is too far outside the box of `seg`'s control points to lie on it. */
function clearOf(seg: Seg, p: Point, weld: Spread): boolean {
  const slack = weld.x + weld.y;
  let left = true, right = true, below = true, above = true;
  for (const q of seg) {
    left &&= q.x > p.x + slack; right &&= q.x < p.x - slack;
    below &&= q.y > p.y + slack; above &&= q.y < p.y - slack;
  }
  return left || right || below || above;
}

/** Interior samples a stretch must lie on the other segment at to count as shared. */
const SAMPLES = [0.25, 0.5, 0.75];

/**
 * The ends of the stretch `a` and `b` share, or null when they share none.
 * Each end of a shared stretch is an end of one segment lying on the other,
 * so only those are tried: two segments of degree three or less that share a
 * stretch are pieces of one curve and cross nowhere else.
 */
export function sharedStretch(a: Seg, b: Seg, weld: Spread): [OverlapEnd, OverlapEnd] | null {
  const ends: OverlapEnd[] = [];
  const add = (e: OverlapEnd) => {
    if (!ends.some((f) => samePoint(f.p.x - e.p.x, f.p.y - e.p.y, weld))) ends.push(e);
  };
  for (const [tb, p] of [[0, b[0]], [1, b[b.length - 1]]] as const) {
    const ta = clearOf(a, p, weld) ? null : liesOn(a, p, weld);
    if (ta !== null) add({ ta, tb, p });
  }
  for (const [ta, p] of [[0, a[0]], [1, a[a.length - 1]]] as const) {
    const tb = clearOf(b, p, weld) ? null : liesOn(b, p, weld);
    if (tb !== null) add({ ta, tb, p });
  }
  let best: [OverlapEnd, OverlapEnd] | null = null;
  for (let i = 0; i < ends.length; i++) {
    for (let j = i + 1; j < ends.length; j++) {
      const [e, f] = ends[i].ta <= ends[j].ta ? [ends[i], ends[j]] : [ends[j], ends[i]];
      if (best && f.ta - e.ta <= best[1].ta - best[0].ta) continue;
      const on = SAMPLES.every((s) => liesOn(b, evalSeg(a, lerp(e.ta, f.ta, s)), weld) !== null);
      if (on) best = [e, f];
    }
  }
  return best;
}

/** Whether `e` and `f` join the same two vertices along the same curve. */
function coincide(e: Edge, f: Edge): boolean {
  const same = e.from === f.from && e.to === f.to;
  if (!same && !(e.from === f.to && e.to === f.from)) return false;
  const weld = weldOf(e, f);
  return SAMPLES.every((s) => liesOn(f.seg, evalSeg(e.seg, s), weld) !== null);
}

/**
 * `edges` with every set of pieces lying along one another made one edge,
 * the first of them, naming the others in `also`. A piece joins a set only
 * when it lies along every one in it, so two sides of a thin contour stay
 * apart though another outline runs between them.
 */
export function mergeCoincident(edges: readonly Edge[]): Edge[] {
  const byEnds = new Map<string, Edge[]>();
  const out: Edge[] = [];
  for (const e of edges) {
    const key = e.from < e.to ? `${e.from},${e.to}` : `${e.to},${e.from}`;
    const list = byEnds.get(key) ?? [];
    const twin = list.find((f) => coincide(f, e) && (f.also ?? []).every((g) => coincide(g.edge, e)));
    if (twin) {
      (twin.also ??= []).push({ edge: e, sign: relativeDirection(twin, e) });
      continue;
    }
    list.push(e);
    byEnds.set(key, list);
    out.push(e);
  }
  return out;
}

function relativeDirection(a: Edge, b: Edge): 1 | -1 {
  if (a.from !== b.from) return -1;
  if (a.from !== a.to) return 1;
  let forward = 0, backward = 0;
  for (const t of SAMPLES) {
    const p = evalSeg(a.seg, t);
    const q = evalSeg(b.seg, t), r = evalSeg(b.seg, 1 - t);
    forward += Math.hypot(p.x - q.x, p.y - q.y);
    backward += Math.hypot(p.x - r.x, p.y - r.y);
  }
  return forward <= backward ? 1 : -1;
}
