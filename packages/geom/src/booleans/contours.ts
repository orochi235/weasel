/** Reading a path into contours, and what a set of contours encloses. */

import { segmentsCross } from '../polyline';
import type { Path, PathFillRule, RectPath } from '../path';
import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { Point } from '../paths/cubicMath';
import { EPS } from '../scalar';
import { fillsOpenSubpaths } from '../openFill';
import { resolveCorners } from '../paths/corners';
import { originOf, worldCoords } from '../paths/pathOrigin';
import { type Contour, type Seg, type SegSource, evalSeg, derivSeg, reverseContour, sideCoeffs, signChanges } from './contourSegments';

/** The contours a fill of `path` covers: an open subpath closes implicitly
 *  where a fill closes it, and is left out where one does not. */
export function parseContours(path: Path): Contour[] {
  const fillsOpen = path.kind === 'rect' || fillsOpenSubpaths(path);
  return parseSubpaths(path).filter((s) => s.closed || fillsOpen).map((s) => s.segs);
}

export interface Subpath {
  segs: Contour;
  /** Closed by a `Z` (or a rect); the closing edge, if any, is in `segs`. */
  closed: boolean;
}

/** A subpath read from a path, and where it sits there. */
export interface ParsedSubpath extends Subpath {
  /** Its index among all the path's subpaths, as `splitSubpaths` counts them. */
  index: number;
}

/**
 * Subpaths of `path` with their segments, less any that draws nothing. With `implicitClose` (the default,
 * as a fill sees them) every subpath ends in its closing edge; without it,
 * only a subpath closed by `Z` does, as a stroke sees them. With `sourceOf`, each segment holds the `source` it
 * answers for the two anchors it runs between, numbered on `path` with its corners cut.
 */
export function parseSubpaths(given: Path, implicitClose = true, sourceOf?: SegSourceReader): ParsedSubpath[] {
  const path = resolveCorners(given);
  if (path.kind === 'rect') return rectSubpaths(path, sourceOf);
  const out: ParsedSubpath[] = [];
  let cur: Contour = [];
  let index = -1;
  let open = false;
  // A subpath that opens without an `M` starts at the origin, as it is drawn.
  let start: Point = { ...originOf(path) };
  let pen: Point = start;
  let count = 0, startAt = -1, penAt = -1;
  const add = (seg: Seg, to: number) => { cur.push(withSource(seg, sourceOf, penAt, to)); };
  const finish = (closed: boolean) => {
    if (cur.length > 0 && (closed || implicitClose) && (pen.x !== start.x || pen.y !== start.y)) {
      add(closingEdge(pen, start), startAt);
    }
    if (cur.length > 0) out.push({ segs: cur, closed, index });
    cur = [];
    pen = start;
    penAt = startAt;
    open = false;
  };
  const c = worldCoords(path);
  let k = 0;
  for (const cmd of path.commands) {
    if (cmd === PATH_M) finish(false);
    if (cmd !== PATH_Z && !open) {
      open = true;
      index++;
    }
    if (cmd === PATH_M) {
      start = pen = { x: c[k], y: c[k + 1] };
      startAt = count;
      k += 2;
    } else if (cmd === PATH_L) {
      const e = { x: c[k], y: c[k + 1] };
      if (e.x !== pen.x || e.y !== pen.y) add([pen, e], count);
      pen = e;
      k += 2;
    } else if (cmd === PATH_Q) {
      const e = { x: c[k + 2], y: c[k + 3] };
      add([pen, { x: c[k], y: c[k + 1] }, e], count);
      pen = e;
      k += 4;
    } else if (cmd === PATH_C) {
      const e = { x: c[k + 4], y: c[k + 5] };
      add([pen, { x: c[k], y: c[k + 1] }, { x: c[k + 2], y: c[k + 3] }, e], count);
      pen = e;
      k += 6;
    } else if (cmd === PATH_Z) {
      finish(true);
    }
    if (cmd !== PATH_Z) penAt = count++;
  }
  finish(false);
  return out;
}

/** The outline of a rect as the same path written in commands gives it: no edge where a side has no length. */
function rectSubpaths({ x, y, width: w, height: h }: RectPath, sourceOf?: SegSourceReader): ParsedSubpath[] {
  const p = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const segs = p.map((q, i) => withSource(i === 3 ? closingEdge(q, p[0]) : [q, p[i + 1]], sourceOf, i, (i + 1) % 4))
    .filter(([a, b]) => a.x !== b.x || a.y !== b.y);
  return segs.length > 0 ? [{ segs, closed: true, index: 0 }] : [];
}

/** What the segment between anchors `from` and `to` of a parsed path is of its source. */
export type SegSourceReader = (from: number, to: number) => SegSource | undefined;

const withSource = (seg: Seg, sourceOf: SegSourceReader | undefined, from: number, to: number): Seg =>
  (sourceOf ? Object.assign(seg, { source: sourceOf(from, to) }) : seg);

function closingEdge(pen: Point, start: Point) {
  return Object.assign([pen, start], { syntheticClose: true as const });
}

/** Whether any contour crosses another or itself, judged on a flattening. */
export function contoursIntersect(contours: Contour[], tol: number): boolean {
  type Edge = { x0: number; y0: number; x1: number; y1: number; c: number; i: number; n: number };
  const edges: Edge[] = [];
  contours.forEach((contour, ci) => {
    const pts: Point[] = [];
    for (const s of contour) {
      let n = 1;
      if (s.length > 2) {
        let len = 0;
        for (let i = 0; i + 1 < s.length; i++) len += Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y);
        n = Math.min(64, Math.max(2, Math.ceil(Math.sqrt(len / Math.max(tol, 1e-3)))));
      }
      for (let i = 0; i < n; i++) pts.push(evalSeg(s, i / n));
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      edges.push({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, c: ci, i, n: pts.length });
    }
  });
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const f = edges[j];
      if (e.c === f.c && (j - i === 1 || (e.i === 0 && f.i === f.n - 1))) continue;
      if (Math.max(e.x0, e.x1) < Math.min(f.x0, f.x1) || Math.max(f.x0, f.x1) < Math.min(e.x0, e.x1)) continue;
      if (Math.max(e.y0, e.y1) < Math.min(f.y0, f.y1) || Math.max(f.y0, f.y1) < Math.min(e.y0, e.y1)) continue;
      if (segmentsCross(e.x0, e.y0, e.x1, e.y1, f.x0, f.y0, f.x1, f.y1)) return true;
    }
  }
  return false;
}

/** Winding number of `q`, by a ray cast in +x against the exact curves. */
export function windingAt(q: Point, contours: Contour[]): number {
  const dir = { x: 1, y: 0 };
  let w = 0;
  for (const contour of contours) {
    for (const s of contour) {
      for (const c of signChanges(sideCoeffs(s, q, dir), true)) {
        if (evalSeg(s, c.t).x > q.x) w += c.after > 0 ? 1 : -1;
      }
    }
  }
  return w;
}

/** The diagonal of the box around every control point of `contours`. */
export function extentOf(contours: Contour[]): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of contours) for (const s of c) for (const p of s) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return Math.hypot(maxX - minX, maxY - minY);
}

/**
 * How far off a contour of `contours` a side probe goes: `relative` of their
 * extent, but never less than the coordinates' rounding can resolve.
 */
export function probeDistance(contours: Contour[], relative: number): number {
  let magnitude = 0;
  for (const c of contours) for (const s of c) for (const p of s) magnitude = Math.max(magnitude, Math.abs(p.x), Math.abs(p.y));
  return Math.max(extentOf(contours) * relative, 16 * Number.EPSILON * magnitude, 1e-9);
}

/** The area below which a region cut from `contours` is rounding, not a piece. */
export function negligibleArea(contours: Contour[]): number {
  const extent = extentOf(contours);
  return extent * extent * EPS * EPS;
}

/**
 * The contours that bound the fill, each turned so the fill lies on its left.
 * A contour with fill on both sides or neither (a same-direction inner ring
 * under nonzero) bounds nothing and is dropped.
 */
export function orientBoundaries(contours: Contour[], fillRule: PathFillRule): Contour[] {
  const filled = (q: Point) => {
    const w = windingAt(q, contours);
    return fillRule === 'evenodd' ? (w & 1) !== 0 : w !== 0;
  };
  const eps = probeDistance(contours, 1e-6);

  const out: Contour[] = [];
  for (const contour of contours) {
    let probe = contour[0];
    let best = -1;
    for (const s of contour) {
      const len = Math.hypot(s[s.length - 1].x - s[0].x, s[s.length - 1].y - s[0].y);
      if (len > best) { best = len; probe = s; }
    }
    // A cubic's one cusp can sit at t = 0.5, where the tangent vanishes.
    const t = [0.5, 0.25, 0.75].find((u) => speedAt(probe, u) > best * 1e-6);
    if (t === undefined) continue;
    const p = evalSeg(probe, t);
    let tan = derivSeg(probe, t);
    const tl = speedAt(probe, t);
    tan = { x: tan.x / tl, y: tan.y / tl };
    const left = filled({ x: p.x - tan.y * eps, y: p.y + tan.x * eps });
    const right = filled({ x: p.x + tan.y * eps, y: p.y - tan.x * eps });
    if (left && !right) out.push(contour);
    else if (right && !left) out.push(reverseContour(contour));
  }
  return out;
}

const speedAt = (s: Contour[number], t: number): number => {
  const d = derivSeg(s, t);
  return Math.hypot(d.x, d.y);
};
