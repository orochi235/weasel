import type { PolygonPath } from '../path';
import { resolveCorners } from '../paths/corners';
import { hasCorners } from '../paths/cornerSpec';
import { anchorsToPath, pathToAnchors, type PenAnchor } from '../paths/anchors';
import { cubicPointAt, type Point } from '../paths/cubicMath';
import { fitPointRun, keepCorner } from '../paths/fitRun';
import { nearestOnSegment } from '../nearest';
import { lerp } from '../scalar';

/** Options for {@link warpPath}. */
export interface WarpPathOptions {
  /** How far, in output units, the refitted curves may stray from the warped
   *  original where it is sampled: at least 8 times evenly along each segment,
   *  more along a longer one, and halved where the warp bends a stretch between
   *  two samples. A bend narrower than the spacing between samples can pass
   *  unseen. Default 0.5. */
  tolerance?: number;
  /** Warp the outline drawn, corner specs expanded into plain geometry, so a
   *  round corner lands as the curve the map makes of it. Off, each spec stays
   *  on its anchor and rounds the warped path anew. Default false. */
  expandCorners?: boolean;
}

const MIN_SAMPLES = 8;
const MAX_SAMPLES = 64;
/** How far the warped curve may stray from the chord between two samples, as a share of the tolerance. */
const FLATNESS = 0.25;
/** Most times a span between two even samples is halved where the warp bends it. */
const MAX_HALVINGS = 6;
/** How far along a segment, as a curve parameter, its end tangent is read. */
const TANGENT_STEP = 1e-3;

/**
 * `path` carried through `map`, point by point, and refitted as cubics within
 * `tolerance` of the warped curve. Every anchor stays an anchor, at the point
 * it maps to, so the result edits like the original; a segment the map keeps
 * straight without reversing stays a straight segment, and one it bends gains anchors only where
 * one cubic cannot follow it. Fill rules carry over.
 */
export function warpPath(
  path: PolygonPath,
  map: (p: Point) => Point,
  opts: WarpPathOptions = {},
): PolygonPath {
  const tol = Math.max(opts.tolerance ?? 0.5, 1e-6);
  const source = opts.expandCorners && hasCorners(path) ? resolveCorners(path) : path;
  const { anchors, closed } = pathToAnchors(source);
  const out: PenAnchor[][] = anchors.map((sub, s) => warpSubpath(sub, closed[s], map, tol));
  return anchorsToPath(out, closed, source);
}

function warpSubpath(sub: PenAnchor[], closed: boolean, map: (p: Point) => Point, tol: number): PenAnchor[] {
  const n = sub.length;
  if (n === 0) return [];
  const out: PenAnchor[] = [];
  const segments = closed && (n > 1 || sub[0].inHandle || sub[0].outHandle) ? n : n - 1;
  if (segments === 0) {
    const { x, y } = map(sub[0]);
    out.push({ x, y });
  }
  for (let i = 0; i < segments; i++) {
    const a = sub[i];
    const b = sub[(i + 1) % n];
    const at = segmentCurve(a, b);
    const count = sampleCount(a, b, tol);
    const pts = sampleWarped((t) => {
      const { x, y } = map(at(t));
      return { x, y };
    }, count, tol);
    const start = pts[0];
    const end = pts[pts.length - 1];
    const tStart = unit(sub2(map(at(TANGENT_STEP)), start));
    const tEnd = unit(sub2(map(at(1 - TANGENT_STEP)), end));
    const run = dedupe(pts);
    const closing = closed && i === segments - 1;
    if (run.length < 2) {
      if (out.length === 0) out.push({ x: start.x, y: start.y });
      if (!closing) { out.push({ x: end.x, y: end.y }); keepCorner(out[out.length - 1], b); }
      continue;
    }
    fitWarpRun(run, tStart, tEnd, tol, out, closing);
    if (!closing) keepCorner(out[out.length - 1], b);
  }
  keepCorner(out[0], sub[0]);
  return out;
}

function fitWarpRun(run: Point[], first: Point, last: Point, tol: number, out: PenAnchor[], closing: boolean): void {
  let start = 0;
  let tStart = first;
  let turn = -1;
  let ux = 0, uy = 0;
  for (let i = 1; i + 1 < run.length; i++) {
    const a = run[i - 1], b = run[i], c = run[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    if (dx * (c.x - b.x) + dy * (c.y - b.y) < 0) {
      turn = i;
      const length = Math.hypot(dx, dy);
      ux = dx / length;
      uy = dy / length;
    }
    if (turn < 0) continue;
    const tip = run[turn];
    const retreat = (tip.x - c.x) * ux + (tip.y - c.y) * uy;
    if (retreat < 0) turn = -1;
    else if (retreat > tol) {
      fitPointRun(run.slice(start, turn + 1), tStart, { x: -ux, y: -uy }, tol, out, false);
      tStart = unit(sub2(run[turn + 1], tip));
      start = turn;
      turn = -1;
    }
  }
  fitPointRun(start === 0 ? run : run.slice(start), tStart, last, tol, out, closing);
}

/** The segment from `a` to `b` as a function of its curve parameter. */
function segmentCurve(a: PenAnchor, b: PenAnchor): (t: number) => Point {
  if (!a.outHandle && !b.inHandle) return (t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  const c1 = a.outHandle ?? a;
  const c2 = b.inHandle ?? b;
  return (t) => cubicPointAt(a, c1, c2, b, t);
}

/** Samples enough to resolve a bend on the scale of the tolerance, within bounds. */
function sampleCount(a: PenAnchor, b: PenAnchor, tol: number): number {
  const c1 = a.outHandle ?? a;
  const c2 = b.inHandle ?? b;
  const len = Math.hypot(c1.x - a.x, c1.y - a.y) + Math.hypot(c2.x - c1.x, c2.y - c1.y) + Math.hypot(b.x - c2.x, b.y - c2.y);
  return Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.ceil(len / (8 * tol))));
}

/**
 * The warped curve sampled `count` times evenly in its parameter, then halved
 * wherever it strays from the chord between two samples by more than a share
 * of `tol`: a warp can bend a stretch the even samples step straight over,
 * and the refit reads the curve only through them.
 */
function sampleWarped(curve: (t: number) => Point, count: number, tol: number): Point[] {
  const flat = FLATNESS * tol;
  const out: Point[] = [curve(0)];
  const span = (t0: number, p0: Point, t1: number, p1: Point, depth: number) => {
    const tm = (t0 + t1) / 2;
    const pm = curve(tm);
    if (depth < MAX_HALVINGS && fromChord(pm, p0, p1) > flat) {
      span(t0, p0, tm, pm, depth + 1);
      span(tm, pm, t1, p1, depth + 1);
    } else {
      out.push(p1);
    }
  };
  for (let k = 0; k < count; k++) span(k / count, out[out.length - 1], (k + 1) / count, curve((k + 1) / count), 0);
  return out;
}

/** How far `p` lies from the segment `a`–`b`. */
function fromChord(p: Point, a: Point, b: Point): number {
  return nearestOnSegment(p.x, p.y, a.x, a.y, b.x, b.y).distance;
}

function dedupe(pts: Point[]): Point[] {
  return pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
}

const sub2 = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
function unit(p: Point): Point {
  const len = Math.hypot(p.x, p.y);
  return len === 0 ? { x: 0, y: 0 } : { x: p.x / len, y: p.y / len };
}
