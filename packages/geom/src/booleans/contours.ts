/** Reading a path into contours, and what a set of contours encloses. */

import { nearlyParallel } from '../scalar';
import { wrapPositive } from '../angle';
import { boxPairs } from '../paths/boxPairs';
import { segmentCrossings, segmentSelfCrossing } from '../intersect/segmentIntersections';
import type { Path, PathFillRule, RectPath } from '../path';
import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { Point } from '../paths/cubicMath';
import { fillsOpenSubpaths } from '../openFill';
import { resolveCorners } from '../paths/corners';
import { originOf, worldCoords } from '../paths/pathOrigin';
import { type Contour, type Seg, type SegSource, derivSeg, evalSeg, nearestOnSeg, reverseContour, sideCoeffs, signChanges, signedArea } from './contourSegments';
import { castHits, fills, outlineSet, standOn } from './outlineCasts';
import { COMPUTED, roundingOf, sweptArea } from './rounding';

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
  /** A contour that draws a point when dots are requested. */
  dot?: true;
}

/**
 * Subpaths of `path` with their segments, less any that draws nothing. With `implicitClose` (the default,
 * as a fill sees them) every subpath ends in its closing edge; without it,
 * only a subpath closed by `Z` does, as a stroke sees them. With `sourceOf`, each segment holds the `source` it
 * answers for the two anchors it runs between, numbered on `path` with its corners cut.
 */
export function parseSubpaths(
  given: Path, implicitClose = true, sourceOf?: SegSourceReader, keepDots = false,
): ParsedSubpath[] {
  const path = resolveCorners(given);
  if (path.kind === 'rect') return rectSubpaths(path, sourceOf, keepDots);
  const out: ParsedSubpath[] = [];
  let cur: Contour = [];
  let index = -1;
  let open = false, drew = false, hasLength = false;
  // A subpath that opens without an `M` starts at the origin, as it is drawn.
  let start: Point = { ...originOf(path) };
  let pen: Point = start;
  let count = 0, startAt = -1, penAt = -1;
  const add = (seg: Seg, to: number) => {
    if (keepDots && !hasLength) hasLength = seg.some((p) => p.x !== pen.x || p.y !== pen.y);
    cur.push(withSource(seg, sourceOf, penAt, to));
  };
  const finish = (closed: boolean) => {
    if (cur.length > 0 && (closed || implicitClose) && (pen.x !== start.x || pen.y !== start.y)) {
      add(closingEdge(pen, start), startAt);
    }
    if (keepDots && open && cur.length === 0 && (drew || closed)) cur.push([start, start]);
    if (cur.length > 0) {
      if (keepDots && !hasLength) out.push({ segs: cur, closed, index, dot: true });
      else out.push({ segs: cur, closed, index });
    }
    drew = hasLength = false;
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
      drew = true;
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
function rectSubpaths(
  { x, y, width: w, height: h }: RectPath, sourceOf: SegSourceReader | undefined, keepDots: boolean,
): ParsedSubpath[] {
  const p = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const segs = p.map((q, i) => withSource(i === 3 ? closingEdge(q, p[0]) : [q, p[i + 1]], sourceOf, i, (i + 1) % 4))
    .filter(([a, b]) => a.x !== b.x || a.y !== b.y);
  if (segs.length > 0) return [{ segs, closed: true, index: 0 }];
  return keepDots ? [{ segs: [[p[0], p[0]]], closed: true, index: 0, dot: true }] : [];
}

/** What the segment between anchors `from` and `to` of a parsed path is of its source. */
export type SegSourceReader = (from: number, to: number) => SegSource | undefined;

const withSource = (seg: Seg, sourceOf: SegSourceReader | undefined, from: number, to: number): Seg =>
  (sourceOf ? Object.assign(seg, { source: sourceOf(from, to) }) : seg);

function closingEdge(pen: Point, start: Point) {
  return Object.assign([pen, start], { syntheticClose: true as const });
}

/** Whether any of the authored segments cross each other or themselves. */
export function contoursIntersect(contours: Contour[]): boolean {
  const segments = contours.flat();
  if (segments.some((seg) => {
    const self = segmentSelfCrossing(seg);
    return self !== null && (self.ta > 0 || self.tb < 1);
  })) return true;
  const before = new Int32Array(segments.length), after = new Int32Array(segments.length);
  let offset = 0;
  for (const contour of contours) {
    const n = contour.length;
    for (let k = 0; k < n; k++) {
      before[offset + k] = offset + (k + n - 1) % n;
      after[offset + k] = offset + (k + 1) % n;
    }
    offset += n;
  }
  const boxes = segments.map((seg) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of seg) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    return [x0, y0, x1, y1] as const;
  });
  for (const [i, j] of boxPairs(boxes)) {
    const a = segments[i], b = segments[j];
    for (const { ta, tb } of segmentCrossings(a, b)) {
      if (after[i] === j && ta >= 1 - JOINT && tb <= JOINT) continue;
      if (before[i] === j && ta <= JOINT && tb >= 1 - JOINT) continue;
      if (crossesAt(segments, before, after, i, j, ta, tb)) return true;
    }
  }
  return false;
}

const JOINT = 1e-8;

function crossesAt(
  segs: readonly Seg[], before: Int32Array, after: Int32Array,
  i: number, j: number, ta: number, tb: number,
): boolean {
  if (ta > JOINT && ta < 1 - JOINT && tb > JOINT && tb < 1 - JOINT) {
    const a = derivSeg(segs[i], ta), b = derivSeg(segs[j], tb);
    return !nearlyParallel(a.x, a.y, b.x, b.y);
  }
  const a = travelRays(segs, before, after, i, ta), b = travelRays(segs, before, after, j, tb);
  if (!a || !b) return false;
  const [a0, a1] = a, [b0, b1] = b;
  const turn = 2 * Math.PI;
  const extent = wrapPositive(a1 - a0, turn);
  const bIn = wrapPositive(b0 - a0, turn), bOut = wrapPositive(b1 - a0, turn);
  const onRay = (angle: number) => angle < JOINT || turn - angle < JOINT || Math.abs(angle - extent) < JOINT;
  return !onRay(bIn) && !onRay(bOut) && (bIn < extent) !== (bOut < extent);
}

/** Directions leaving the crossing along both sides of its contour. */
function travelRays(
  segs: readonly Seg[], before: Int32Array, after: Int32Array, i: number, t: number,
): [number, number] | null {
  if (t > JOINT && t < 1 - JOINT) {
    const { x, y } = derivSeg(segs[i], t);
    if (x === 0 && y === 0) return null;
    const angle = Math.atan2(y, x);
    return [angle, angle + Math.PI];
  }
  const atStart = t <= JOINT;
  const into = endpointRay(segs[atStart ? before[i] : i], true);
  const out = endpointRay(segs[atStart ? i : after[i]], false);
  return into === undefined || out === undefined ? null : [into, out];
}

function endpointRay(seg: Seg, end: boolean): number | undefined {
  const p = seg[end ? seg.length - 1 : 0];
  for (let i = 1; i < seg.length; i++) {
    const q = seg[end ? seg.length - 1 - i : i];
    if (q.x !== p.x || q.y !== p.y) return Math.atan2(q.y - p.y, q.x - p.x);
  }
  return undefined;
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

/** Whether `p` lies on one of `segs`, to the rounding of its coordinates. */
export function onOutline(p: Point, segs: readonly Seg[]): boolean {
  const slack = COMPUTED * Math.max(Math.abs(p.x), Math.abs(p.y));
  return segs.some((s) => nearestOnSeg(s, p).distance <= slack);
}

/** Places along a segment to ask which side of another outline it is on: it may touch that one at any of them. */
const ASKED = [0.5, 0.25, 0.75];

/**
 * Whether `inner` lies in what `outer` encloses, for contours that do not cross but may touch or share edges. Any
 * point of `inner` off `outer` answers for all of it. With none the two are one outline: a hole then lies in it, as
 * one that fills it does, and an outer boundary does not.
 */
export function contourWithin(inner: Contour, outer: Contour): boolean {
  for (const t of ASKED) {
    for (const s of inner) {
      const p = evalSeg(s, t);
      if (!onOutline(p, outer)) return windingAt(p, [outer]) !== 0;
    }
  }
  return signedArea(inner) < 0;
}

/** The diagonal of the box around every control point of `contours`. */
export function extentOf(contours: readonly Contour[]): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of contours) for (const s of c) for (const p of s) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return Math.hypot(maxX - minX, maxY - minY);
}

/**
 * Whether `region`, loops cut from a path whose coordinates are measured from
 * `frame`, is no larger than rounding could leave between a cut and an outline
 * drawn along each other, and so is no piece.
 */
export function isRounding(region: readonly Contour[], frame: Point | undefined): boolean {
  let area = 0, swept = 0;
  for (const c of region) {
    area += signedArea(c);
    for (const s of c) {
      const { stored } = roundingOf(s, frame);
      for (let i = 0; i + 1 < s.length; i++) swept += sweptArea(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y, stored);
    }
  }
  return Math.abs(area) <= swept;
}

/**
 * How finely to flatten `contour` among operands flattened within `tolerance`:
 * that, or for a contour it would lose, a hundredth of its width (its area over
 * its extent), but no finer than `alone` of its extent, which is what it would
 * get by itself.
 */
export function flatteningFor(contour: Contour, tolerance: number, alone: number): number {
  const extent = extentOf([contour]);
  if (!(extent * alone < tolerance)) return tolerance;
  return Math.min(tolerance, Math.max(extent * alone, (Math.abs(signedArea(contour)) / extent) * 1e-2)) || tolerance;
}

/**
 * The contours that bound the fill, each turned so the fill lies on its left.
 * A contour with fill on both sides or neither (a same-direction inner ring
 * under nonzero) bounds nothing and is dropped.
 */
export function orientBoundaries(contours: Contour[], fillRule: PathFillRule): Contour[] {
  const set = outlineSet(contours, fillRule);
  const out: Contour[] = [];
  for (const contour of contours) {
    let longest = contour[0];
    let best = -1;
    for (const s of contour) {
      const len = Math.hypot(s[s.length - 1].x - s[0].x, s[s.length - 1].y - s[0].y);
      if (len > best) { best = len; longest = s; }
    }
    const middle = boundaryProbe(longest, set, 0, 1);
    const orientation = middle?.clear ? middle.turn : clearProbe(contour, set, longest) ?? middle?.turn;
    if (orientation === 1) out.push(contour);
    else if (orientation === -1) out.push(reverseContour(contour));
  }
  return out;
}

function boundaryProbe(seg: Seg, set: ReturnType<typeof outlineSet>, t0: number, t1: number) {
  const from = standOn(seg, t0, t1);
  if (!from) return undefined;
  let onLeft = 0, along = 0, clear = true;
  for (const h of castHits(from, set, 0)) {
    if (h.pos > h.noise) onLeft += h.step;
    else {
      along += h.step;
      if (h.seg !== seg) clear = false;
    }
  }
  const left = fills(onLeft, set.fillRule), right = fills(onLeft + along, set.fillRule);
  return { clear, turn: Number(left) - Number(right) };
}

function clearProbe(contour: Contour, set: ReturnType<typeof outlineSet>, longest: Seg): number | undefined {
  for (const seg of contour) {
    const ranges = seg === longest ? [[0, 0.5], [0.5, 1]] : [[0, 1], [0, 0.5], [0.5, 1]];
    for (const [lo, hi] of ranges) {
      const probe = boundaryProbe(seg, set, lo, hi);
      if (probe?.clear) return probe.turn;
    }
  }
  return undefined;
}
