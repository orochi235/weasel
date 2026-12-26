/**
 * Putting corner specs back on a path an operation rebuilt from expanded
 * geometry. Booleans, trims and cuts work on what a path draws, its corners
 * cut and spanned (`resolveCorners`); wherever a corner's cut comes through
 * whole, it folds back into its anchor and spec, and only a corner the
 * operation cut into or moved stays expanded.
 */
import type { Path, PolygonPath } from '../path';
import { nearestOnCubic, nearestOnSegment } from '../nearest';
import { PathBuilder } from './builder';
import { flatAnchorIndices } from './cornerCarry';
import { decodeContours, flatIndexOf, type Contour, type Seg } from './cornerSegments';
import { cubicPointAt, type Point } from './cubicMath';
import type { CornerPiece } from './cornerShape';
import { compactCorners, cornerSpecAt, withoutCorners, type CornerSpec } from './cornerSpec';
import { cornerCuts, type CornerCut } from './corners';
import { distance, lerpPoint } from '../points2';

/** A corner a rebuilt path may hold expanded: the anchor and spec it folds
 *  back into, and the cut it is drawn as, from `start` to `end`. */
export interface CornerTrace {
  anchor: Point;
  spec: CornerSpec;
  start: Point;
  end: Point;
  pieces: readonly CornerPiece[];
}

/** How far a point may sit from where a corner draws it and still count as on it. */
export const CORNER_RESTORE_TOLERANCE = 1e-3;

/** The corners `path` cuts, as {@link restoreCorners} looks for them. */
export function cornerTraces(path: Path): CornerTrace[] {
  if (path.kind !== 'polygon') return [];
  return cornerCuts(path).map(({ anchor, spec, start, end, pieces }) => ({ anchor, spec, start, end, pieces }));
}

/**
 * `result` with the corners of `sources` folded back in wherever it still
 * draws them whole: an operation's output, rebuilt from what the sources
 * draw. A corner the operation cut into, or whose edges it moved, stays as
 * the plain geometry it already is.
 */
export function keepCorners(sources: readonly Path[], result: PolygonPath, tolerance = CORNER_RESTORE_TOLERANCE): PolygonPath {
  return keepCornersTracked(sources, result, tolerance).path;
}

/** A path with corners folded back, and the anchor of the path before each of its own was: a folded corner's is the
 *  end of its cut. Both count anchors as `countPathAnchors` does. `sources` is null where nothing folded. */
export interface RestoredCorners { path: PolygonPath; sources: number[] | null }

/** {@link keepCorners}, saying which anchor of `result` each anchor of the answer was. */
export function keepCornersTracked(
  sources: readonly Path[], result: PolygonPath, tolerance = CORNER_RESTORE_TOLERANCE,
): RestoredCorners {
  return restoreCornersTracked(result, sources.flatMap(cornerTraces), tolerance);
}

/** How near `p` comes to `t`'s cut, and how far along the cut that is: the nearest piece's index plus its parameter. */
function nearestOnTrace(p: Point, t: CornerTrace): { distance: number; station: number } {
  let from = t.start;
  let distance = Infinity, station = 0;
  t.pieces.forEach((piece, k) => {
    const near = piece.kind === 'line'
      ? nearestOnSegment(p.x, p.y, from.x, from.y, piece.to.x, piece.to.y)
      : nearestOnCubic(p.x, p.y, from.x, from.y, piece.c1.x, piece.c1.y, piece.c2.x, piece.c2.y, piece.to.x, piece.to.y);
    if (near.distance < distance) { distance = near.distance; station = k + near.t; }
    from = piece.to;
  });
  return { distance, station };
}

/** Whether `p` is within `tol` of the cut `t` draws. */
export function onTrace(p: Point, t: CornerTrace, tol: number): boolean {
  return nearestOnTrace(p, t).distance <= tol;
}

/** The blossom of cubic `s` at `(u, v, w)`. */
function blossom(s: Seg, u: number, v: number, w: number): Point {
  const a = lerpPoint(s.p0, s.c1, u), b = lerpPoint(s.c1, s.c2, u), c = lerpPoint(s.c2, s.p3, u);
  const d = lerpPoint(a, b, v), e = lerpPoint(b, c, v);
  return lerpPoint(d, e, w);
}

/** The parameter, past `[0, 1]` on the side `from` gives, where cubic `s`
 *  carried on as the same polynomial passes through `target`; null if it does not. */
function extendTo(s: Seg, target: Point, from: 0 | 1, tol: number): number | null {
  const at = (u: number) => blossom(s, u, u, u);
  const d1 = (u: number): Point => {
    const a = blossom(s, u, u, 0), b = blossom(s, u, u, 1);
    return { x: 3 * (b.x - a.x), y: 3 * (b.y - a.y) };
  };
  const speed = Math.hypot(d1(from).x, d1(from).y);
  if (speed === 0) return null;
  let u = from + (from === 1 ? 1 : -1) * distance(at(from), target) / speed;
  for (let i = 0; i < 30; i++) {
    const p = at(u), d = d1(u);
    const dd = d.x * d.x + d.y * d.y;
    if (dd === 0) break;
    u -= ((p.x - target.x) * d.x + (p.y - target.y) * d.y) / dd;
  }
  return distance(at(u), target) <= tol ? u : null;
}

/** `s` with its start moved to `start` and its end to `end`, either left
 *  where it was when undefined; null when a curve cannot reach them. */
function reachSeg(s: Seg, start: Point | undefined, end: Point | undefined, tol: number): Seg | null {
  const p0 = start ?? s.p0, p3 = end ?? s.p3;
  if (s.line) return { line: true, p0, c1: p0, c2: p3, p3 };
  const u0 = start ? extendTo(s, start, 0, tol) : 0;
  const u1 = end ? extendTo(s, end, 1, tol) : 1;
  if (u0 === null || u1 === null) return null;
  return { line: false, p0, c1: blossom(s, u0, u0, u1), c2: blossom(s, u0, u1, u1), p3 };
}

/** A stretch of a contour's anchors, `from` to `to` going forward, that draws one corner. */
interface Run { from: number; to: number; trace: CornerTrace }

/** Whether anchor `a`, reached or left by straight edge `edge`, ends a corner's
 *  cut at `p`: it sits there, or it sits on the cut and the edge runs through
 *  `p` to it, as when flattening has merged the cut's end into the edge. */
function endsCut(a: Point, edge: Seg, p: Point, t: CornerTrace, tol: number): boolean {
  if (distance(a, p) <= tol) return true;
  return edge.line && onTrace(a, t, tol)
    && nearestOnSegment(p.x, p.y, edge.p0.x, edge.p0.y, edge.p3.x, edge.p3.y).distance <= tol;
}

/** Whether segment `seg`, between two anchors on a cut, runs along it: a chord across a round cut has both ends on
 *  it and its middle well off it. */
function liesOnTrace(seg: Seg, t: CornerTrace, tol: number): boolean {
  return [0.25, 0.5, 0.75].every((u) => onTrace(blossom(seg, u, u, u), t, tol));
}

function findRun(c: Contour, t: CornerTrace, tol: number): Run | null {
  const n = c.anchors.length;
  for (let i = c.closed ? 0 : 1; i < n; i++) {
    for (const [first, last] of [[t.start, t.end], [t.end, t.start]] as const) {
      const a0 = c.anchors[i];
      if (!endsCut(a0, c.segs[(i - 1 + n) % n], first, t, tol)) continue;
      const forward = first === t.start;
      let prev = a0, station = nearestOnTrace(a0, t).station;
      for (let j = i + 1, steps = 1; steps < c.segs.length; j++, steps++) {
        if (!c.closed && j >= n - 1) break;
        const a = c.anchors[j % n];
        const seg = c.segs[(j - 1) % n];
        if (!liesOnTrace(seg, t, tol)) break;
        const near = nearestOnTrace(a, t);
        if (near.distance <= tol) {
          // A run that doubles back along the cut draws more than the cut does.
          if ((forward ? near.station < station : near.station > station) && distance(a, prev) > tol) break;
          prev = a;
          station = near.station;
        }
        if (endsCut(a, c.segs[j % n], last, t, tol)) return { from: i, to: j % n, trace: t };
        if (near.distance > tol) break;
      }
      if (distance(a0, first) > tol && cutThrough(c, i, last, t, tol)) return { from: i, to: i, trace: t };
    }
  }
  return null;
}

/** Whether anchor `i` is the corner of a cut that passes through it, as a square one does, with its edge out running
 *  on through the cut's `last` end: the cut drawn whole with its ends merged into the edges. */
function cutThrough(c: Contour, i: number, last: Point, t: CornerTrace, tol: number): boolean {
  const out = c.closed || i < c.anchors.length - 1 ? c.segs[i] : undefined;
  const a = c.anchors[i];
  return out !== undefined && distance(a, t.anchor) <= tol && distance(a, last) > tol && endsCut(a, out, last, t, tol);
}

/** The anchors a run covers, its ends included. */
function covered(run: Run, n: number): number[] {
  const out: number[] = [];
  for (let k = run.from; ; k = (k + 1) % n) {
    out.push(k);
    if (k === run.to) return out;
  }
}

interface Node { at: Point; spec: CornerSpec | null; source: number; run?: Run }
interface Rebuilt { nodes: Node[]; segs: Seg[]; closed: boolean }
/** A contour folded, or the runs whose edges could not reach their anchors. */
type Fold = Rebuilt | { failed: Run[] };

/** `c` with each of `runs` folded into its anchor. Two runs sharing an end anchor are corners whose cuts meet: the
 *  straight edge between them goes from one anchor to the next, dropping the shared point. */
function foldContour(c: Contour, runs: readonly Run[], specs: readonly (CornerSpec | null)[], tol: number): Fold {
  const n = c.anchors.length;
  const runAt = new Map<number, Run>();
  for (const run of runs) runAt.set(run.from, run);
  // A contour that starts on a corner's cut starts at that corner's anchor, and where two cuts meet, at the one ending there.
  const begin = runs.find((run) => run.from !== 0 && covered(run, n).includes(0))?.from ?? 0;
  const nodes: Node[] = [];
  const exits: number[] = []; // anchor each node's outgoing segment leaves from
  let k = begin;
  do {
    const run = runAt.get(k);
    if (run) {
      nodes.push({ at: run.trace.anchor, spec: run.trace.spec, source: c.sources[run.to]!, run });
      exits.push(run.to);
      k = run.to !== k && runAt.has(run.to) ? run.to : (run.to + 1) % n;
    } else {
      nodes.push({ at: c.anchors[k], spec: specs[k] ?? null, source: c.sources[k]! });
      exits.push(k);
      k = (k + 1) % n;
    }
  } while (k !== begin);
  const segs: Seg[] = [];
  const count = c.closed ? nodes.length : nodes.length - 1;
  for (let m = 0; m < count; m++) {
    const exit = exits[m]!;
    const from = nodes[m]!, to = nodes[(m + 1) % nodes.length]!;
    const reached = to.run?.from === exit
      ? meetingEdge(from.at, c.anchors[exit]!, to.at, tol)
      : reachSeg(c.segs[exit]!, from.run && from.at, to.run && to.at, tol);
    if (!reached) return { failed: blocking(c.segs[exit]!, from, to, exit, tol) };
    segs.push({ ...reached, source: c.segs[exit]!.source });
  }
  return { nodes, segs, closed: c.closed };
}

/** The straight edge from `a` to `b` when the shared cut point `via` lies on it, else null. */
function meetingEdge(a: Point, via: Point, b: Point, tol: number): Seg | null {
  if (nearestOnSegment(via.x, via.y, a.x, a.y, b.x, b.y).distance > tol) return null;
  return { line: true, p0: a, c1: a, c2: b, p3: b };
}

/** The runs to blame when the edge leaving anchor `exit` cannot reach `from` and `to`: each end that cannot be
 *  reached alone, else both. */
function blocking(seg: Seg, from: Node, to: Node, exit: number, tol: number): Run[] {
  if (to.run?.from === exit) return [to.run];
  const out: Run[] = [];
  if (from.run && !reachSeg(seg, from.at, undefined, tol)) out.push(from.run);
  if (to.run && !reachSeg(seg, undefined, to.at, tol)) out.push(to.run);
  return out.length > 0 ? out : [from.run, to.run].filter((r): r is Run => r !== undefined);
}

/** A corner folded into the written path: the contour it is on, its trace, and its flat anchor index. */
interface Placed { contour: number; trace: CornerTrace; flat: number }

function write(contours: readonly Rebuilt[], result: PolygonPath): { path: PolygonPath; sources: number[]; placed: Placed[] } {
  const b = new PathBuilder();
  if (result.origin) b.setOrigin(result.origin.x, result.origin.y);
  const written: { node: Node; contour: number; source: number }[] = [];
  contours.forEach(({ nodes, segs, closed }, contour) => {
    b.moveTo(nodes[0]!.at.x, nodes[0]!.at.y);
    written.push({ node: nodes[0]!, contour, source: nodes[0]!.source });
    segs.forEach((s, m) => {
      const to = nodes[(m + 1) % nodes.length]!;
      const closing = closed && m === segs.length - 1;
      if (closing && s.line) return;
      if (s.line) b.lineTo(to.at.x, to.at.y);
      else b.curveTo(s.c1.x, s.c1.y, s.c2.x, s.c2.y, to.at.x, to.at.y);
      written.push({ node: to, contour, source: closing ? s.source ?? to.source : to.source });
    });
    if (closed) b.close();
  });
  const { commands, coords, origin } = b.build();
  const built: PolygonPath = { ...withoutCorners(result), commands, coords, ...(origin ? { origin } : {}) };
  const flat = flatAnchorIndices(built);
  const corners: (CornerSpec | null)[] = [];
  const placed: Placed[] = [];
  written.forEach(({ node, contour }, k) => {
    const at = flat[k]!;
    if (!node.spec || at < 0) return;
    while (corners.length < at) corners.push(null);
    corners[at] = node.spec;
    if (node.run) placed.push({ contour, trace: node.run.trace, flat: at });
  });
  const compact = compactCorners(corners);
  return { path: compact ? { ...built, corners: compact } : built, sources: written.map((w) => w.source), placed };
}

/** The folded corners `path` does not cut again where their traces say, each checked at its own anchor. */
function failedPlacements(path: PolygonPath, placed: readonly Placed[], tol: number): Placed[] {
  const cuts = cornerCuts(path);
  return placed.filter(({ trace: t, flat }) => !cuts.some((cut) => cut.index === flat
    && distance(cut.anchor, t.anchor) <= tol && sameCut(cut, t, tol)));
}

/** Whether `cut` runs between `t`'s ends, either way round, along `t` all the way. */
function sameCut(cut: CornerCut, t: CornerTrace, tol: number): boolean {
  const ends = (distance(cut.start, t.start) <= tol && distance(cut.end, t.end) <= tol)
    || (distance(cut.start, t.end) <= tol && distance(cut.end, t.start) <= tol);
  if (!ends) return false;
  let from = cut.start;
  return cut.pieces.every((piece) => {
    const p0 = from;
    from = piece.to;
    return [0.25, 0.5, 0.75].every((u) => onTrace(piece.kind === 'line'
      ? lerpPoint(p0, piece.to, u)
      : cubicPointAt(p0, piece.c1, piece.c2, piece.to, u), t, tol));
  });
}

/** The runs of `traces` on `c`, none passing `skip` or an anchor holding a spec, each sharing at most an end anchor
 *  with another, as two corners whose cuts meet do. */
function runsOn(c: Contour, traces: readonly CornerTrace[], skip: ReadonlySet<CornerTrace>, specs: readonly (CornerSpec | null)[], tol: number): Run[] {
  const runs: Run[] = [];
  const used = new Set<number>();
  const starts = new Set<number>(), ends = new Set<number>();
  for (const t of traces) {
    if (skip.has(t)) continue;
    const run = findRun(c, t, tol);
    if (!run) continue;
    const span = covered(run, c.anchors.length);
    const meets = (k: number) => (k === run.from && ends.has(k) && !starts.has(k)) || (k === run.to && starts.has(k) && !ends.has(k));
    // An anchor holding a spec draws its own cut, not the bare point the run matched, and keeps it.
    if (span.some((k) => (used.has(k) && !meets(k)) || specs[k])) continue;
    for (const k of span) used.add(k);
    starts.add(run.from);
    ends.add(run.to);
    runs.push(run);
  }
  return runs;
}

/**
 * `result` with each of `traces` it draws whole folded back into its anchor
 * and spec. A trace counts as drawn when a run of anchors goes from one end
 * of its cut to the other along it, the edges either side carry on to its
 * anchor, and the folded corner cuts the same again. Specs `result` already
 * holds are kept. A trace that fails on one contour is left expanded there alone.
 */
export function restoreCorners(result: PolygonPath, traces: readonly CornerTrace[], tolerance = CORNER_RESTORE_TOLERANCE): PolygonPath {
  return restoreCornersTracked(result, traces, tolerance).path;
}

/** {@link restoreCorners}, saying which anchor of `result` each anchor of the answer was. */
export function restoreCornersTracked(
  result: PolygonPath, traces: readonly CornerTrace[], tolerance = CORNER_RESTORE_TOLERANCE,
): RestoredCorners {
  if (traces.length === 0) return { path: result, sources: null };
  const contours = decodeContours(result);
  const specOf = (flat: number | undefined) => (flat === undefined ? null : cornerSpecAt(result, flat));
  const specs = contours.map((c) => c.anchors.map((_a, k) => specOf(flatIndexOf(c, k)) ?? (k === 0 ? specOf(c.twin) : null)));
  // Per contour, the traces that failed to fold there. Each attempt but the last adds at least one.
  const rejected = contours.map(() => new Set<CornerTrace>());
  for (let attempt = 0; attempt <= traces.length * contours.length; attempt++) {
    let retry = false;
    const rebuilt = contours.map((c, ci): Rebuilt => {
      const runs = runsOn(c, traces, rejected[ci]!, specs[ci]!, tolerance);
      const plain = { nodes: c.anchors.map((at, k) => ({ at, spec: specs[ci]![k]!, source: c.sources[k]! })), segs: c.segs, closed: c.closed };
      if (runs.length === 0) return plain;
      const fold = foldContour(c, runs, specs[ci]!, tolerance);
      if (!('failed' in fold)) return fold;
      for (const r of fold.failed) rejected[ci]!.add(r.trace);
      retry = true;
      return plain;
    });
    if (retry) continue;
    const { path, sources, placed } = write(rebuilt, result);
    if (placed.length === 0) return { path: result, sources: null };
    const bad = failedPlacements(path, placed, tolerance);
    if (bad.length === 0) return { path, sources };
    for (const p of bad) rejected[p.contour]!.add(p.trace);
  }
  return { path: result, sources: null };
}
