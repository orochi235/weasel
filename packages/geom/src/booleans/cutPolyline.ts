/** The cut polyline itself: where it crosses itself, and the loops it closes inside a path. */

import { polygonRegion, segmentEnters, segmentLeaves, type HitRegion } from '../hitRegion';
import { nearlyParallel, lerp } from '../scalar';
import type { Point } from '../paths/cubicMath';
import { type Contour, evalSeg, reverseContour, signedArea } from './contourSegments';
import { type Crossing, findCrossings } from './cutCrossings';
import { loopLinks } from './chordContacts';
import { traceLoops } from './cutLoops';
import { assembleRegions } from './cutRegions';
import { contourWithin, isRounding, onOutline, windingAt } from './contours';

export function distinctPoints(cut: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of cut) {
    const q = out[out.length - 1];
    if (!q || q.x !== p.x || q.y !== p.y) out.push({ x: p.x, y: p.y });
  }
  return out;
}

/** The stretch of the cut from one station to the next, wrapping a closed cut. */
function cutBetween(cut: Point[], from: Pick<Crossing, 'pt' | 's'>, to: Pick<Crossing, 'pt' | 's'>, end: number): Point[] {
  const out = [from.pt];
  for (let v = Math.floor(from.s) + 1; v < end; v++) out.push(cut[v % (cut.length - 1)]);
  out.push(to.pt);
  return out;
}

export function* chordRuns(cut: Point[], crossings: Crossing[]) {
  const closed = isClosedCut(cut);
  const n = cut.length - 1;
  for (let i = 0; i + (closed ? 0 : 1) < crossings.length; i++) {
    const from = crossings[i], to = crossings[(i + 1) % crossings.length];
    const end = to.s + (i + 1 === crossings.length ? n : 0);
    if (from.enters && !to.enters && end - from.s > 1e-9) {
      yield { from, to, run: splitLoops(cutBetween(cut, from, to, end)).spine };
    }
  }
}

/** Where segments p0→p1 and q0→q1 cross at a point interior to both, or null. */
function properCrossing(p0: Point, p1: Point, q0: Point, q1: Point): Point | null {
  const r = { x: p1.x - p0.x, y: p1.y - p0.y };
  const s = { x: q1.x - q0.x, y: q1.y - q0.y };
  if (nearlyParallel(r.x, r.y, s.x, s.y)) return null;
  const den = r.x * s.y - r.y * s.x;
  const qp = { x: q0.x - p0.x, y: q0.y - p0.y };
  const t = (qp.x * s.y - qp.y * s.x) / den;
  const u = (qp.x * r.y - qp.y * r.x) / den;
  const eps = 1e-9;
  if (t <= eps || t >= 1 - eps || u <= eps || u >= 1 - eps) return null;
  return { x: p0.x + t * r.x, y: p0.y + t * r.y };
}

/**
 * `run` split where it crosses or comes back to its own track: each loop it
 * closes, as the ring of points from the crossing round to it again, and the
 * spine left once every loop is taken out. Loops are taken as they close, so
 * each is simple. A run ending where it started is itself a loop, and leaves
 * no spine.
 */
export function splitLoops(run: Point[]): { spine: Point[]; loops: Point[][] } {
  const spine = [run[0]];
  const loops: Point[][] = [];
  for (let i = 1; i < run.length; i++) {
    const to = run[i];
    for (;;) {
      const from = spine[spine.length - 1];
      if (from.x === to.x && from.y === to.y) break;
      const prior = spine[spine.length - 2];
      if (prior && onSegment(prior, from, to, true)) {
        spine.pop();
        continue;
      }
      if (prior && onSegment(to, from, prior, false)) {
        spine[spine.length - 1] = to;
        break;
      }
      const hit = firstReturn(spine, to);
      if (!hit) { spine.push(to); break; }
      if (hit.vertex) {
        loops.push(spine.slice(hit.j));
        spine.length = hit.j + 1;
      } else {
        loops.push([hit.x, ...spine.slice(hit.j + 1)]);
        spine.length = hit.j + 1;
        spine.push(hit.x);
      }
    }
  }
  return spine.length < 2 ? { spine: [], loops } : { spine, loops };
}

/**
 * Where the step from the spine's last point to `to` first meets the spine
 * again: crossing segment `j`, or at its vertex `j` when `vertex` is set.
 */
function firstReturn(spine: Point[], to: Point): { j: number; x: Point; vertex: boolean } | null {
  const from = spine[spine.length - 1];
  let hit: { j: number; x: Point; vertex: boolean; d: number } | null = null;
  const offer = (j: number, x: Point, vertex: boolean) => {
    const d = Math.hypot(x.x - from.x, x.y - from.y);
    if (!hit || d < hit.d) hit = { j, x, vertex, d };
  };
  for (let j = 0; j + 2 < spine.length; j++) {
    const x = properCrossing(from, to, spine[j], spine[j + 1]);
    if (x) offer(j, x, false);
    if (onSegment(spine[j], from, to, true)) offer(j, spine[j], true);
    else if (onSegment(to, spine[j], spine[j + 1], false)) offer(j, to, false);
  }
  return hit;
}

/** Whether `p` lies on segment a→b past `a`, and up to or short of `b` as `withEnd` says. */
function onSegment(p: Point, a: Point, b: Point, withEnd: boolean): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, px = p.x - a.x, py = p.y - a.y;
  const len2 = dx * dx + dy * dy;
  const u = (px * dx + py * dy) / len2;
  if (!(u > 1e-9 && (withEnd ? u <= 1 + 1e-9 : u < 1 - 1e-9))) return false;
  return Math.abs(dx * py - dy * px) <= 1e-9 * len2;
}

/** The point at position `s` along the cut. */
function pointAt(cut: Point[], s: number): Point {
  const k = Math.min(Math.floor(s), cut.length - 2);
  const f = s - k;
  const a = cut[k], b = cut[k + 1];
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
}

function isClosedCut(cut: Point[]): boolean {
  const n = cut.length - 1;
  return n >= 3 && cut[0].x === cut[n].x && cut[0].y === cut[n].y;
}

/**
 * A closed cut that crosses the boundary, turned to start and end outside
 * the fill so its chords read enter-then-exit like any other cut's. Any other
 * cut comes back unchanged.
 */
export function openClosedCut(cut: Point[], boundaries: Contour[]): Point[] {
  const n = cut.length - 1;
  if (!isClosedCut(cut)) return cut;
  const crossings = findCrossings(boundaries, cut);
  const after = (i: number) => i + 1 < crossings.length ? crossings[i + 1].s : crossings[0].s + n;
  const k = crossings.findIndex((c, i) => !c.enters && after(i) - c.s > 1e-9);
  if (k < 0) return cut;
  const next = after(k);
  const s = ((crossings[k].s + next) / 2) % n;
  const seg = Math.min(Math.floor(s), n - 1);
  const start = pointAt(cut, s);
  const ring = cut.slice(0, n);
  return distinctPoints([start, ...ring.slice(seg + 1), ...ring.slice(0, seg + 1), start]);
}

/**
 * The loops the cut closes inside the fill, each a ring of points. A loop
 * lies within one stretch of the cut between boundary crossings, so it
 * crosses no boundary. One that a chord of the cut, or an earlier loop, runs
 * through is left out.
 */
export function interiorLoops(cut: Point[], boundaries: Contour[]): Point[][] {
  const crossings = findCrossings(boundaries, cut);
  const chords = Array.from(chordRuns(cut, crossings), ({ run }) => run);
  const last = cut.length - 1;
  const closed = isClosedCut(cut) && crossings.length > 0;
  const stops = closed ? crossings : [{ s: 0, pt: cut[0] }, ...crossings, { s: last, pt: cut[last] }];
  const rings: Point[][] = [];
  const loops: Point[][] = [];
  for (let i = 0; i + (closed ? 0 : 1) < stops.length; i++) {
    const a = stops[i], b = stops[(i + 1) % stops.length];
    const end = b.s + (i + 1 === stops.length ? last : 0);
    if (end - a.s <= 1e-9) continue;
    const run = cutBetween(cut, a, b, end);
    for (const loop of splitLoops(distinctPoints(run)).loops) {
      if (!loopInside(loop, boundaries)) continue;
      const ring = [...loop, loop[0]];
      const region = polygonRegion(loop);
      if (chords.some((chord) => conflicts(region, chord, false)) ||
        rings.some((prior) => conflicts(region, prior, true))) continue;
      rings.push(ring);
      loops.push(loop);
    }
  }
  return loops;
}

function loopInside(loop: Point[], boundaries: Contour[]): boolean {
  let inside = false;
  const edges = boundaries.flat();
  for (let i = 0; i < loop.length; i++) {
    const p = evalSeg([loop[i], loop[(i + 1) % loop.length]], 0.5);
    if (onOutline(p, edges)) continue;
    if (windingAt(p, boundaries) === 0) return false;
    inside = true;
  }
  return inside;
}

function connected(contours: Contour[]): Contour[][] {
  return assembleRegions(contours.filter((c) => signedArea(c) > 0), contours.filter((c) => signedArea(c) < 0));
}

function loopRegions(boundaries: Contour[], ring: Contour): Contour[][] {
  const links = loopLinks(boundaries, ring);
  if (links.size === 0) return connected([...boundaries, ring]);
  const { loops, untouched } = traceLoops(boundaries, links);
  return connected([...loops, ...untouched]);
}

/** Cut interior loops out of their connected owners, keeping all missed components together at the end. */
export function cutOutLoops(regions: Contour[][], missed: Contour[], loops: Point[][], frame: Point): boolean {
  let cut = false;
  const untouched = connected(missed);
  for (const loop of loops) {
    let ring: Contour = loop.map((p, i) => [p, loop[(i + 1) % loop.length]]);
    if (isRounding([ring], frame)) continue;
    if (signedArea(ring) < 0) ring = reverseContour(ring);
    const probe = polygonRegion(loop).interiorPoint();
    if (!probe) continue;
    const owners = [...regions, ...untouched].flatMap((r, i) => loopInside(loop, r) ? [{ r, i }] : []);
    const owner = owners.length === 1 ? owners[0] : owners.find(({ r }) => windingAt(probe, r) !== 0);
    if (!owner) continue;
    const { r, i } = owner;
    const inside: Contour[] = [], outside: Contour[] = [];
    for (const c of r) (contourWithin(c, ring) ? inside : outside).push(c);
    const remainder = loopRegions(outside, reverseContour(ring));
    if (i < regions.length) regions.splice(i, 1, ...remainder);
    else {
      untouched.splice(i - regions.length, 1);
      regions.push(...remainder);
    }
    regions.push(...loopRegions(inside, ring));
    cut = true;
  }
  if (cut && untouched.length > 0) regions.push(untouched.flat());
  return cut;
}

function conflicts(region: HitRegion, line: Point[], closed: boolean): boolean {
  let inside = false, outside = false;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    inside ||= segmentEnters(region, a.x, a.y, b.x, b.y);
    outside ||= segmentLeaves(region, a.x, a.y, b.x, b.y);
    if (inside && outside) return true;
  }
  return closed && !inside && !outside;
}

/** Whether polylines `a` and `b` share any point, a touch at a vertex or an end included. */
export function polylinesMeet(a: Point[], b: Point[]): boolean {
  for (let i = 0; i + 1 < a.length; i++) {
    for (let j = 0; j + 1 < b.length; j++) {
      if (segmentsMeet(a[i], a[i + 1], b[j], b[j + 1])) return true;
    }
  }
  return false;
}

function segmentsMeet(p0: Point, p1: Point, q0: Point, q1: Point): boolean {
  const lp = Math.hypot(p1.x - p0.x, p1.y - p0.y), lq = Math.hypot(q1.x - q0.x, q1.y - q0.y);
  const tol = 1e-9 * lp * lq;
  const side = (a: Point, b: Point, c: Point): number => {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return v > tol ? 1 : v < -tol ? -1 : 0;
  };
  const d1 = side(q0, q1, p0), d2 = side(q0, q1, p1), d3 = side(p0, p1, q0), d4 = side(p0, p1, q1);
  if (d1 * d2 > 0 || d3 * d4 > 0) return false;
  if (d1 !== 0 || d2 !== 0 || d3 !== 0 || d4 !== 0) return true;
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  const at = (q: Point) => (q.x - p0.x) * dx + (q.y - p0.y) * dy;
  const len2 = dx * dx + dy * dy;
  return Math.max(at(q0), at(q1)) >= -tol && Math.min(at(q0), at(q1)) <= len2 + tol;
}
