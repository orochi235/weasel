/**
 * The region a path fills, redrawn as its outline alone: contours that
 * overlap or cross are cut where they cross and only the pieces with fill on
 * one side are kept. Curves stay curves.
 */
import { cubicEvalAt } from '../curve';
import type { Path, PolygonPath } from '../path';
import { PathBuilder } from './builder';
import { lineSegment, pathToCubicContours, splitSegment, type CubicSegment } from './cubicContours';
import { crossingsAmong } from './crossingsAmong';
import { cubicChordControls } from './cubicMath';
import { filledSide, windingOf } from './mergeRegionSides';
import { welder } from './pointWelder';
import { nearestOnSeg } from '../booleans/contourSegments';
import { asSeg, overlapCuts, type Cut } from './straightOverlaps';
import { frameOf } from '../booleans/rounding';
import { straightRun } from './straightCubic';
import { closedSignedArea } from './winding';

/** Options for {@link mergeRegion}. */
export interface MergeRegionOptions {
  /** The path's precision, in its units: ends a thousandth of this apart
   *  are joined, and features no wider than that may merge; which side of
   *  each piece is filled is read against the exact curves. Default 0.01.
   *  Anything but a positive finite number throws a `RangeError`. */
  tolerance?: number;
}

type Pt = [number, number];


/**
 * The region `path` fills under `'nonzero'`, as contours that neither cross
 * nor overlap, wound so the fill lies on the same side of each as it does on
 * most of `path`. Stroking it traces only the region's edge. Every subpath
 * counts as closed. A contour that comes back to a point it left is split
 * there, so outlines touching at a point are contours of their own. Answers
 * `path`'s own contours, unchanged, where nothing needs cutting, dropping, or
 * splitting.
 */
export function mergeRegion(path: Path, opts: MergeRegionOptions = {}): PolygonPath {
  const tol = opts.tolerance ?? 0.01;
  if (!(tol > 0 && Number.isFinite(tol))) throw new RangeError(`tolerance must be a positive number, not ${tol}`);
  const contours = pathToCubicContours(path).filter((c) => c.segs.length > 0);
  const snap = tol * 1e-3;
  const all = weld(contours.flatMap((c) => closeContour(c.segs, snap)), snap).map((s) => straightened(s, snap));
  // A positively wound region fills to the right of travel (`growRegion`).
  const fillLeft = closedSignedArea(path) < 0;
  // A segment another contour already runs along carries no edge of its own; its twin decides that.
  const segs = distinct(all, snap);
  const cuts: Cut[][] = segs.map(() => []);
  // Edges crossing at one point get a point per pair, a few ulps apart: every cut there takes the first.
  const shared = welder(snap);
  const frame = frameOf(path);
  const overlapping = overlapCuts(segs, cuts, snap, frame);
  for (const x of crossingsAmong(segs, overlapping, frame)) {
    const p = shared(crossingPoint(segs[x.a]!, x.s, segs[x.b]!, x.t, snap));
    cuts[x.a]!.push({ t: x.s, p });
    cuts[x.b]!.push({ t: x.t, p });
  }
  const winding = windingOf(all);
  const pieces: CubicSegment[] = [];
  let changed = segs.length < all.length || contours.some((c) => revisits(closeContour(c.segs, snap), snap));
  segs.forEach((seg, i) => {
    const parts = cutSegment(seg, cuts[i]!, snap);
    if (parts.length > 1) changed = true;
    const run = straightRun(seg, frame);
    for (const { part: piece, t } of parts) {
      const c = piece.c;
      const part = run ? lineSegment(c[0], c[1], c[6], c[7]) : piece;
      // Probed on the source curve rather than the piece, whose ends were moved onto shared points.
      const side = filledSide(seg, t, winding, tol);
      if (side === null) changed = true;
      else if (side === fillLeft) pieces.push(part);
      else {
        changed = true;
        pieces.push(reversed(part));
      }
    }
  });
  const b = new PathBuilder();
  if (!changed) {
    for (const c of contours) emit(b, closeContour(c.segs, snap));
    return b.build();
  }
  for (const ring of chain(once(pieces, snap))) emit(b, ring);
  return b.build();
}

/** Whether `segs`, one contour, leaves a point within `snap` of one it has already left, so `chain` splits it there. */
function revisits(segs: readonly CubicSegment[], snap: number): boolean {
  const at = welder(snap);
  const left = new Set<Pt>();
  for (const s of segs) {
    const p = at([s.c[0], s.c[1]]);
    if (left.has(p)) return true;
    left.add(p);
  }
  return false;
}

/** `pieces` with each one two contours share kept once, known by its welded ends and, for a curve, by lying within
 *  `snap` of the other however each was split, and every piece that runs back over another dropped along with it: a
 *  spike of no width a sliver left. */
function once(pieces: readonly CubicSegment[], snap: number): CubicSegment[] {
  const ends = (c: readonly number[], a: number, b: number) => `${c[a]},${c[a + 1]}|${c[b]},${c[b + 1]}`;
  const byEnds = new Map<string, CubicSegment[]>();
  const kept = new Set<CubicSegment>();
  const twin = (key: string, p: CubicSegment) => byEnds.get(key)?.find((q) => kept.has(q) && coincide(p, q, snap));
  for (const p of pieces) {
    const fwd = ends(p.c, 0, 6);
    if (twin(fwd, p)) continue;
    const back = twin(ends(p.c, 6, 0), p);
    if (back) {
      kept.delete(back);
      continue;
    }
    kept.add(p);
    byEnds.set(fwd, [...(byEnds.get(fwd) ?? []), p]);
  }
  return pieces.filter((p) => kept.has(p));
}

const SAMPLES = [0.25, 0.5, 0.75];

/** Whether two pieces between the same ends draw the same edge: both straight, or both curves lying within `snap` of
 *  each other. */
function coincide(p: CubicSegment, q: CubicSegment, snap: number): boolean {
  if (p.line || q.line) return p.line && q.line;
  const on = asSeg(q);
  return SAMPLES.every((t) => {
    const [x, y] = cubicEvalAt(...p.c, t);
    return nearestOnSeg(on, { x, y }).distance <= snap;
  });
}

/** `segs` less each that runs, either way, where an earlier one does: the same welded ends, and every handle
 *  within `snap` of the earlier one's, or both straight. */
function distinct(segs: readonly CubicSegment[], snap: number): CubicSegment[] {
  const byEnds = new Map<string, CubicSegment[]>();
  const ends = (c: readonly number[], a: number, b: number) => `${c[a]},${c[a + 1]}|${c[b]},${c[b + 1]}`;
  const near = (p: CubicSegment, q: CubicSegment, flip: boolean) => p.line && q.line
    || [2, 3, 4, 5].every((k) => Math.abs(p.c[k]! - q.c[flip ? (k < 4 ? k + 2 : k - 2) : k]!) <= snap);
  return segs.filter((s) => {
    const fwd = ends(s.c, 0, 6);
    const twins = [...(byEnds.get(fwd) ?? []).map((q) => [q, false] as const),
      ...(byEnds.get(ends(s.c, 6, 0)) ?? []).map((q) => [q, true] as const)];
    if (twins.some(([q, flip]) => near(s, q, flip))) return false;
    byEnds.set(fwd, [...(byEnds.get(fwd) ?? []), s]);
    return true;
  });
}

/** `segs` with every straight edge no longer than `snap` dropped, each gap
 *  that leaves closed by moving the next start back, or bridged by a straight
 *  edge where it is wider, and ending where it starts. */
function closeContour(given: readonly CubicSegment[], snap: number): CubicSegment[] {
  const short = (s: CubicSegment) => s.line && Math.hypot(s.c[6] - s.c[0], s.c[7] - s.c[1]) <= snap;
  const segs = given.filter((s) => !short(s));
  if (segs.length === 0) return [];
  const out: CubicSegment[] = [];
  let bridge: CubicSegment | null = null;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!;
    const prev = (i === 0 ? segs[segs.length - 1]! : out[out.length - 1]!).c;
    if (prev[6] === s.c[0] && prev[7] === s.c[1]) out.push(s);
    else if (Math.hypot(prev[6] - s.c[0], prev[7] - s.c[1]) <= snap) out.push(moveEnds(s, [prev[6], prev[7]], [s.c[6], s.c[7]]));
    else {
      const gap = lineSegment(prev[6], prev[7], s.c[0], s.c[1]);
      if (i === 0) bridge = gap;
      else out.push(gap);
      out.push(s);
    }
  }
  if (bridge) out.push(bridge);
  return out;
}

/**
 * `segs` with every end within `snap` of an earlier one moved onto it, and
 * any straight edge that leaves with no length dropped, so contours that
 * nearly share a corner share it exactly.
 */
function weld(segs: readonly CubicSegment[], snap: number): CubicSegment[] {
  if (!(snap > 0)) return [...segs];
  const at = welder(snap);
  const out: CubicSegment[] = [];
  for (const s of segs) {
    const a = at([s.c[0], s.c[1]]),
      b = at([s.c[6], s.c[7]]);
    if (s.line && a === b) continue;
    out.push(a[0] === s.c[0] && a[1] === s.c[1] && b[0] === s.c[6] && b[1] === s.c[7] ? s : moveEnds(s, a, b));
  }
  return out;
}

/** `seg` as a straight edge when it is a curve whose handles both lie within `snap` of its chord and between its
 *  ends, so it dedupes, cuts, and overlaps as the line it draws. */
function straightened(seg: CubicSegment, snap: number): CubicSegment {
  if (seg.line) return seg;
  const c = seg.c;
  const chord = cubicChordControls(c);
  if (!chord) return seg;
  const onChord = ({ along, off }: typeof chord.a) => along >= 0 && along <= chord.length && off <= snap;
  return onChord(chord.a) && onChord(chord.b) ? lineSegment(c[0], c[1], c[6], c[7]) : seg;
}

/** One point for a crossing: the midpoint of the two curves' estimates, or
 *  an end of either segment within `snap` of it, so the cut lands on the
 *  corner already joining it. */
function crossingPoint(a: CubicSegment, s: number, b: CubicSegment, t: number, snap: number): Pt {
  const p = cubicEvalAt(...a.c, s),
    q = cubicEvalAt(...b.c, t);
  const m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  for (const c of [a.c, b.c]) {
    for (const k of [0, 6]) if (Math.hypot(c[k]! - m[0], c[k + 1]! - m[1]) <= snap) return [c[k]!, c[k + 1]!];
  }
  return m;
}

/** `seg` cut at every cut that leaves a piece longer than `snap` either side,
 *  each cut end moved onto its cut's point, a curve's adjacent handle moved
 *  with it; each piece with the parameter on `seg` midway along it. */
function cutSegment(seg: CubicSegment, cuts: Cut[], snap: number): { part: CubicSegment; t: number }[] {
  const inner = cuts.filter((c) => c.t > 0 && c.t < 1).sort((x, y) => x.t - y.t);
  const out: { part: CubicSegment; t: number }[] = [];
  let rest = seg,
    from = 0;
  let start: Pt = [seg.c[0], seg.c[1]];
  for (const cut of inner) {
    const [l, r] = splitSegment(rest, (cut.t - from) / (1 - from));
    if (spanOf(l.c) <= snap || spanOf(r.c) <= snap) continue;
    out.push({ part: moveEnds(l, start, cut.p), t: (from + cut.t) / 2 });
    rest = r;
    from = cut.t;
    start = cut.p;
  }
  out.push({ part: moveEnds(rest, start, [seg.c[6], seg.c[7]]), t: (from + 1) / 2 });
  return out;
}

/** The length of a cubic's control polygon, which is never shorter than the curve. */
function spanOf(c: CubicSegment['c']): number {
  return Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3]) + Math.hypot(c[6] - c[4], c[7] - c[5]);
}

function moveEnds(s: CubicSegment, a: Pt, b: Pt): CubicSegment {
  const c = s.c;
  return {
    c: [a[0], a[1], c[2] + a[0] - c[0], c[3] + a[1] - c[1], c[4] + b[0] - c[6], c[5] + b[1] - c[7], b[0], b[1]],
    line: s.line,
  };
}

function reversed(s: CubicSegment): CubicSegment {
  const c = s.c;
  return { c: [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]], line: s.line };
}

/** The pieces joined end to start into closed rings, a walk that comes back to a point it left closing a ring
 *  there: outlines touching at a point stay apart. */
function chain(pieces: readonly CubicSegment[]): CubicSegment[][] {
  const key = (x: number, y: number) => `${x},${y}`;
  const from = new Map<string, number[]>();
  pieces.forEach((p, i) => {
    const k = key(p.c[0], p.c[1]);
    const list = from.get(k);
    if (list) list.push(i);
    else from.set(k, [i]);
  });
  const used = new Uint8Array(pieces.length);
  const rings: CubicSegment[][] = [];
  for (let i = 0; i < pieces.length; i++) {
    if (used[i]) continue;
    const walk: CubicSegment[] = [];
    const left = new Map<string, number>();
    let at: number | undefined = i;
    while (at !== undefined && !used[at]) {
      used[at] = 1;
      const p: CubicSegment = pieces[at]!;
      left.set(key(p.c[0], p.c[1]), walk.length);
      walk.push(p);
      const end = key(p.c[6], p.c[7]);
      const back = left.get(end);
      if (back !== undefined) {
        const ring = walk.splice(back);
        for (const q of ring) left.delete(key(q.c[0], q.c[1]));
        rings.push(ring);
      }
      at = from.get(end)?.find((j) => !used[j]);
    }
    if (walk.length > 0) rings.push(walk);
  }
  return rings;
}

function emit(b: PathBuilder, ring: readonly CubicSegment[]): void {
  if (ring.length === 0) return;
  const [x0, y0] = ring[0]!.c;
  b.moveTo(x0, y0);
  for (const [i, { c, line }] of ring.entries()) {
    if (line && i === ring.length - 1 && c[6] === x0 && c[7] === y0) break;
    if (line) b.lineTo(c[6], c[7]);
    else b.curveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
  }
  b.close();
}
