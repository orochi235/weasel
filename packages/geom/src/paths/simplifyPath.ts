import type { PolygonPath } from '../path';
import { anchorsToPath, pathToAnchors, type PenAnchor } from './anchors';
import { cubicPointAt, type Point } from './cubicMath';
import { fitPointRun, fitTolerance, keepCorner } from './fitRun';
import { DEG_TO_RAD } from '../angle';
import { cornerTrims, edgeLength, type CornerTrims } from './refitCorners';

/** Options for {@link simplifyPath}. */
export interface SimplifyPathOptions {
  /**
   * An anchor whose path turns by more than this angle, in radians, is a corner:
   * it is kept, and the curve is refitted on either side of it. Default 40°.
   */
  cornerAngle?: number;
}

const CUBIC_SAMPLES = 12;
const MAX_LINE_SAMPLES = 8;
/** How many times longer than both neighbors a straight segment must be to be
 *  kept whole. */
const LONG_STRAIGHT = 4;

/**
 * `path` refitted with as few anchors as hold it within `tolerance`: every
 * point sampled along the original lies within `tolerance` of the result.
 * Corners (see {@link SimplifyPathOptions.cornerAngle}) and the ends of open
 * subpaths stay where they are; the runs between them are refitted as smooth
 * cubics, Schneider-style, and a run that lies within `tolerance` of a line
 * becomes one straight segment. Fill rules carry over.
 */
export function simplifyPath(
  path: PolygonPath,
  tolerance: number,
  opts: SimplifyPathOptions = {},
): PolygonPath {
  const { anchors, closed } = pathToAnchors(path);
  const out: PenAnchor[][] = [];
  const outClosed: boolean[] = [];
  anchors.forEach((sub, s) => {
    out.push(simplifySubpath(sub, closed[s], tolerance, opts));
    outClosed.push(closed[s]);
  });
  return anchorsToPath(out, outClosed, path);
}

/** One subpath of {@link simplifyPath}: its anchors refitted, corners and
 *  open ends kept. */
export function simplifySubpath(
  sub: PenAnchor[],
  closed: boolean,
  tolerance: number,
  opts: SimplifyPathOptions = {},
): PenAnchor[] {
  if (sub.length < 2) return sub.slice();
  const { tol, cosCorner } = fitParams(tolerance, opts);
  const { anchors: m, breaks, trims } = prepare(sub, closed, cosCorner, tol);
  // Every anchor on one point leaves nothing to fit.
  if (m.length < 2) return sub.slice();
  const stops = [...breaks].sort((a, b) => a - b);
  const result: PenAnchor[] = [];
  if (closed && stops.length === 0) {
    const pts = sampleRun(m, 0, m.length, tol);
    const t = unit(sub2(pts[1], pts[pts.length - 2]));
    fitPointRun(pts, t, neg(t), tol, result, true);
    keepCorner(result[0], m[0]);
    return result;
  }
  fitStops(m, closed ? [...stops, stops[0] + m.length] : stops, trims.trim, tol, result, closed);
  return result;
}

/**
 * The anchors of `sub` from index `from` to `to`, refitted the way
 * {@link simplifyPath} refits a subpath: as few as hold the span within
 * `tolerance`, corners inside it kept. Indices run modulo the subpath's
 * length, so on a closed subpath `to` may pass its end and wrap; the span is
 * shorter than one full turn. The two end anchors stay where they are and
 * keep their handles facing out of the span, and their own corners. Answers
 * the anchors from `from` to `to`, both included, to splice in place of the
 * originals.
 */
export function simplifySpan(
  sub: PenAnchor[],
  closed: boolean,
  from: number,
  to: number,
  tolerance: number,
  opts: SimplifyPathOptions = {},
): PenAnchor[] {
  const { tol, cosCorner } = fitParams(tolerance, opts);
  return fitSpan(prepare(sub, closed, cosCorner, tol), sub, from, to, tol);
}

/** {@link simplifySpan} over many spans of one subpath that does not change
 *  between them: what they share is worked out once, for the first. */
export function spanSimplifier(
  sub: PenAnchor[],
  closed: boolean,
  tolerance: number,
  opts: SimplifyPathOptions = {},
): (from: number, to: number) => PenAnchor[] {
  const { tol, cosCorner } = fitParams(tolerance, opts);
  let prep: Prepared | undefined;
  return (from, to) => fitSpan(prep ??= prepare(sub, closed, cosCorner, tol), sub, from, to, tol);
}

/** A subpath as a refit reads it: repeated anchors merged, and the merged
 *  anchors it must keep. */
interface Prepared {
  /** The subpath with each run of anchors joined by nothing merged into one. */
  anchors: PenAnchor[];
  /** The merged anchor each original anchor went into. */
  at: number[];
  breaks: Set<number>;
  /** The cuts the merged anchors' corners draw, which the refit keeps. */
  trims: CornerTrims;
}

function prepare(sub: PenAnchor[], closed: boolean, cosCorner: number, tol: number): Prepared {
  const { anchors, at } = mergeRepeats(sub, closed);
  if (anchors.length < 2) return { anchors, at, breaks: new Set(), trims: { trim: [0], clamped: [false] } };
  const trims = cornerTrims(anchors, closed);
  const breaks = breaksOf(anchors, closed, cosCorner, tol);
  // A clamped cut keeps its length only while the segment that clamps it does.
  trims.clamped.forEach((c, k) => { if (c) breaks.add(k).add((k + 1) % anchors.length); });
  return { anchors, at, breaks, trims };
}

/** `fitSpan` of `prep`, merged from `sub`, between `sub`'s anchors `from` and `to`. */
function fitSpan(prep: Prepared, sub: PenAnchor[], from: number, to: number, tol: number): PenAnchor[] {
  const n = sub.length;
  const { anchors: m, at, breaks, trims } = prep;
  const mf = at[from % n];
  let mt = mf;
  for (let k = from + 1; k <= to; k++) if (at[k % n] !== at[(k - 1) % n]) mt++;
  const first = sub[from % n];
  const last = sub[to % n];
  const result: PenAnchor[] = [{ x: first.x, y: first.y, ...(first.inHandle ? { inHandle: { ...first.inHandle } } : {}) }];
  keepCorner(result[0], first);
  if (mt === mf) {
    result.push({ x: last.x, y: last.y, ...(last.inHandle ? { inHandle: { ...last.inHandle } } : {}) });
  } else {
    const stops = [mf];
    for (let k = mf + 1; k < mt; k++) if (breaks.has(k % m.length)) stops.push(k);
    stops.push(mt);
    fitStops(m, stops, trims.trim, tol, result, false);
  }
  // The ends keep their own corners: one merged with an anchor inside the span never takes that anchor's.
  const end = result[result.length - 1];
  delete end.corner;
  keepCorner(end, last);
  if (last.outHandle) end.outHandle = { ...last.outHandle };
  else delete end.outHandle;
  return result;
}

function fitParams(tolerance: number, opts: SimplifyPathOptions): { tol: number; cosCorner: number } {
  return {
    tol: fitTolerance(tolerance),
    cosCorner: Math.cos(opts.cornerAngle ?? 40 * DEG_TO_RAD),
  };
}

/** Whether `b` follows `a` with no segment drawn between: on one point, with
 *  no handle leaving it. A cubic looping out from the point and back is kept. */
function joinedByNothing(a: PenAnchor, b: PenAnchor): boolean {
  return same(a, b) && (!a.outHandle || same(a.outHandle, a)) && (!b.inHandle || same(b.inHandle, b));
}

/**
 * `sub` with each run of anchors joined by nothing as one anchor: the in-handle
 * of its first, the out-handle of its last, and the first corner spec stored on
 * any of them, or the last at an open subpath's end, so each open end keeps its
 * outermost. Turns, straights and stops are then all judged on distinct points.
 * A closed subpath starts on the merged anchor holding its first.
 */
function mergeRepeats(sub: PenAnchor[], closed: boolean): { anchors: PenAnchor[]; at: number[] } {
  const n = sub.length;
  let start = 0;
  if (closed) {
    while (start < n && joinedByNothing(sub[(start - 1 + n) % n], sub[start])) start++;
    if (start === n) return { anchors: [sub[0]], at: sub.map(() => 0) };
  }
  const groups: number[][] = [];
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    if (k > 0 && joinedByNothing(sub[(i - 1 + n) % n], sub[i])) groups[groups.length - 1].push(i);
    else groups.push([i]);
  }
  // The group holding anchor 0 goes first, so a closed subpath keeps its start.
  const head = groups.findIndex((g) => g.includes(0));
  const ordered = [...groups.slice(head), ...groups.slice(0, head)];
  const at = new Array<number>(n);
  const anchors = ordered.map((g, j) => {
    for (const i of g) at[i] = j;
    const a = sub[g[0]], z = sub[g[g.length - 1]];
    const merged: PenAnchor = { x: a.x, y: a.y };
    if (a.inHandle) merged.inHandle = { ...a.inHandle };
    if (z.outHandle) merged.outHandle = { ...z.outHandle };
    const atEnd = !closed && g.includes(n - 1);
    const spec = (atEnd ? [...g].reverse() : g).find((i) => sub[i].corner);
    if (spec !== undefined) keepCorner(merged, sub[spec]);
    return merged;
  });
  return { anchors, at };
}

/** The anchors a refit must keep: corners, anchors storing a corner shape
 *  (a zero radius included, picked before any radius is set), and both ends
 *  of a long straight. */
function breaksOf(sub: PenAnchor[], closed: boolean, cosCorner: number, tol: number): Set<number> {
  const n = sub.length;
  const breaks = new Set<number>();
  for (let i = 0; i < n; i++) if (isCorner(sub, i, closed, cosCorner) || sub[i].corner) breaks.add(i);
  for (const [from, to] of longStraights(sub, closed, tol)) {
    breaks.add(from);
    breaks.add(to);
  }
  return breaks;
}

/** Fit each run between consecutive `stops` of `sub`, distinct points every
 *  one, and append it to `out`. With `closing`, the last run ends on the
 *  subpath's first anchor. A single segment is kept as it is, and so is a run
 *  whose fit would put an anchor within a corner's `trim`. */
function fitStops(
  sub: PenAnchor[], stops: readonly number[], trim: readonly number[], tol: number, out: PenAnchor[], closing: boolean,
): void {
  const n = sub.length;
  if (out.length === 0) {
    out.push({ x: sub[stops[0] % n].x, y: sub[stops[0] % n].y });
    keepCorner(out[0], sub[stops[0] % n]);
  }
  for (let k = 0; k + 1 < stops.length; k++) {
    const from = stops[k], to = stops[k + 1];
    const closes = closing && k + 2 === stops.length;
    const before = out.length;
    if (to - from > 1) {
      const pts = sampleRun(sub, from, to, tol);
      fitPointRun(pts, unit(sub2(pts[1], pts[0])), unit(sub2(pts[pts.length - 2], pts[pts.length - 1])), tol, out, closes);
    }
    if (to - from === 1 || cutsIntoCorner(out, before, closes, trim[from % n], trim[to % n])) {
      out.length = before;
      copyRun(sub, from, to, out, closes);
    }
    if (!closes) keepCorner(out[out.length - 1], sub[to % n]);
  }
}

/** Whether the segments appended to `out` from index `before` leave less room
 *  beside either end than its corner cuts, `trimFrom` and `trimTo`. */
function cutsIntoCorner(out: PenAnchor[], before: number, closes: boolean, trimFrom: number, trimTo: number): boolean {
  if (!(trimFrom > 0 || trimTo > 0)) return false;
  const ends = [...out.keys()].filter((i) => i >= before - 1);
  if (closes) ends.push(0);
  const first = edgeLength(out[ends[0]], out[ends[1]]);
  if (ends.length === 2) return first < trimFrom + trimTo;
  return first < trimFrom || edgeLength(out[ends[ends.length - 2]], out[ends[ends.length - 1]]) < trimTo;
}

/** Append `sub`'s anchors after `from` through `to` to `out` as they are, the
 *  last folded into `out[0]` when `closes`. */
function copyRun(sub: PenAnchor[], from: number, to: number, out: PenAnchor[], closes: boolean): void {
  const n = sub.length;
  for (let i = from; i < to; i++) {
    const a = sub[i % n], b = sub[(i + 1) % n];
    const prev = out[out.length - 1];
    if (a.outHandle) prev.outHandle = { ...a.outHandle };
    else delete prev.outHandle;
    if (closes && i + 1 === to) {
      if (b.inHandle) out[0].inHandle = { ...b.inHandle };
      else delete out[0].inHandle;
      return;
    }
    out.push(b.inHandle ? { x: b.x, y: b.y, inHandle: { ...b.inHandle } } : { x: b.x, y: b.y });
  }
}

/** Whether the path turns at `sub[i]` by more than the corner angle. */
function isCorner(sub: PenAnchor[], i: number, closed: boolean, cosCorner: number): boolean {
  const n = sub.length;
  const a = sub[i];
  const prev = sub[(i - 1 + n) % n];
  const next = sub[(i + 1) % n];
  if (!closed && (i === 0 || i === n - 1)) return true;
  const from = a.inHandle && !same(a.inHandle, a) ? a.inHandle : prev.outHandle && !same(prev.outHandle, a) ? prev.outHandle : prev;
  const to = a.outHandle && !same(a.outHandle, a) ? a.outHandle : next.inHandle && !same(next.inHandle, a) ? next.inHandle : next;
  const d1 = unit(sub2(a, from));
  const d2 = unit(sub2(to, a));
  return d1.x * d2.x + d1.y * d2.y < cosCorner;
}

/**
 * The straights far longer than the segments either side, as the anchors they
 * run between: flats between curves, kept whole rather than folded into a
 * curve fitted across them. Straight segments that carry on in one line within
 * `tol` count as one straight, so a flat drawn in several pieces is measured
 * whole and its inner anchors are not kept.
 */
function longStraights(sub: PenAnchor[], closed: boolean, tol: number): [number, number][] {
  const n = sub.length;
  const segs = closed ? n : n - 1;
  const has = (k: number): boolean => closed || (k >= 0 && k < segs);
  const len = (k: number): number => {
    if (!has(k)) return 0;
    const a = sub[(k + n) % n];
    const b = sub[(k + 1) % n];
    return Math.hypot(b.x - a.x, b.y - a.y);
  };
  const straight = (k: number): boolean => has(k) && !sub[(k + n) % n].outHandle && !sub[(k + 1) % n].inHandle;
  /** Whether segment `k` carries on segment `k - 1`'s line. */
  const continues = (k: number): boolean => {
    if (!straight(k) || !straight(k - 1)) return false;
    const a = sub[(k - 1 + n) % n], m = sub[k % n], b = sub[(k + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y;
    const span = Math.hypot(dx, dy);
    if (span === 0 || (m.x - a.x) * dx + (m.y - a.y) * dy <= 0 || (b.x - m.x) * dx + (b.y - m.y) * dy <= 0) return false;
    return Math.abs((m.x - a.x) * dy - (m.y - a.y) * dx) / span <= tol;
  };
  const out: [number, number][] = [];
  for (let s = 0; s < segs; s++) {
    if (!straight(s) || continues(s)) continue;
    let e = s, total = len(s);
    while (e + 1 - s < segs && continues(e + 1)) total += len(++e);
    if (total >= LONG_STRAIGHT * Math.max(len(s - 1), len(e + 1))) out.push([s, (e + 1) % n]);
  }
  return out;
}

/** Points along the anchors from index `from` to `to` (mod length), both
 *  anchors included. */
function sampleRun(sub: PenAnchor[], from: number, to: number, tol: number): Point[] {
  const n = sub.length;
  const pts: Point[] = [{ x: sub[from % n].x, y: sub[from % n].y }];
  for (let i = from; i < to; i++) {
    const a = sub[i % n];
    const b = sub[(i + 1) % n];
    if (!a.outHandle && !b.inHandle) {
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.min(MAX_LINE_SAMPLES, Math.max(1, Math.floor(len / (4 * tol))));
      for (let k = 1; k <= steps; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps });
    } else {
      const c1 = a.outHandle ?? a;
      const c2 = b.inHandle ?? b;
      for (let k = 1; k <= CUBIC_SAMPLES; k++) pts.push(cubicPointAt(a, c1, c2, b, k / CUBIC_SAMPLES));
    }
  }
  return dedupe(pts);
}

function dedupe(pts: Point[]): Point[] {
  return pts.filter((p, i) => i === 0 || !same(p, pts[i - 1]));
}

const same = (p: Point, q: Point): boolean => p.x === q.x && p.y === q.y;
const sub2 = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const neg = (p: Point): Point => ({ x: -p.x, y: -p.y });
function unit(p: Point): Point {
  const len = Math.hypot(p.x, p.y);
  return len === 0 ? { x: 0, y: 0 } : { x: p.x / len, y: p.y / len };
}
