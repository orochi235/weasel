/**
 * Corner expansion: a path's corner specs turned into the plain geometry
 * that every reader draws, hits, bounds, and exports.
 */
import type { Path, PolygonPath, RectPath } from '../path';
import { countPathAnchors } from './anchors';
import { splitQuadraticAt } from '../curve';
import { PathBuilder } from './builder';
import { cornerSpecAt, hasCorners, storedCorner, withoutCorners, type CornerSpec } from './cornerSpec';
import { cornerShapeK, cornerShapePieces, type CornerPiece, type CornerShapeFrame } from './cornerShape';
import {
  decodeContours, flatIndexOf, paramAtLength, pointAt, segLength, subCubic, tangentAt,
  type Contour,
} from './cornerSegments';
import type { Point } from './cubicMath';

/** Below this turn (radians) an anchor is smooth, and no corner can be cut. */
export const MIN_TURN = 1e-3;

/** Where and how a corner anchor can be cut. */
export interface CornerFrame {
  /** Flat anchor index. */
  index: number;
  /** Flat index of the end of a line closing the subpath back onto this anchor, which names the same corner. */
  alias?: number;
  /** The spec this corner is drawn by, a zero radius included: the anchor's own, or else its alias's. */
  spec: CornerSpec | null;
  /** The anchor. */
  x: number;
  y: number;
  /** Unit direction from the anchor into the wedge the cut is taken from. */
  bisector: Point;
  /** Half the angle between the two edges at the anchor. */
  halfAngle: number;
  /** How far along each edge the stored spec cuts, its setback, after clamping. */
  trim: number;
  /** The longest cut the edges allow while the neighbors keep theirs. */
  maxTrim: number;
}

interface AnchorCut {
  frame: Omit<CornerFrame, 'trim' | 'maxTrim'>;
  /** The frame's spec when it cuts, or null. */
  spec: CornerSpec | null;
  /** The anchor the spec is stored on, as {@link Contour.sources} numbers them. */
  source: number;
  want: number;
  trim: number;
}

/** The cut each anchor of `c` takes, clamped so that the two cuts on any
 *  segment never meet past each other. Null for an anchor that cannot be cut. */
function contourCuts(path: PolygonPath, c: Contour): (AnchorCut | null)[] {
  const n = c.anchors.length;
  const lengths = c.segs.map(segLength);
  const cuts: (AnchorCut | null)[] = c.anchors.map((a, i) => {
    const inSeg = i > 0 ? c.segs[i - 1] : c.closed ? c.segs[n - 1] : null;
    const outSeg = i < c.segs.length ? c.segs[i] : null;
    // An implicit start no index numbers takes a corner only through the twin a closing line left on it.
    const index = flatIndexOf(c, i) ?? (i === 0 ? c.twin : undefined);
    if (!inSeg || !outSeg || index === undefined) return null;
    const tIn = tangentAt(inSeg, 1);
    const tOut = tangentAt(outSeg, 0);
    if (!tIn || !tOut) return null;
    const turn = Math.acos(Math.max(-1, Math.min(1, tIn.x * tOut.x + tIn.y * tOut.y)));
    if (turn < MIN_TURN || turn > Math.PI - MIN_TURN) return null;
    const bx = tOut.x - tIn.x, by = tOut.y - tIn.y;
    const bl = Math.hypot(bx, by);
    const halfAngle = (Math.PI - turn) / 2;
    const alias = i === 0 && c.twin !== undefined && c.twin !== index ? c.twin : undefined;
    const stored = storedCorner(path, index, alias);
    const byTwin = index === c.twin || (stored !== null && !cornerSpecAt(path, index));
    const spec = stored && stored.radius > 0 ? stored : null;
    const want = spec ? spec.radius : 0;
    return {
      frame: {
        index, ...(alias === undefined ? {} : { alias }), spec: stored,
        x: a.x, y: a.y, bisector: { x: bx / bl, y: by / bl }, halfAngle,
      },
      spec,
      source: byTwin ? c.twinSource! : c.sources[i],
      want,
      trim: want,
    };
  });
  const trims = clampTrims(c, cuts.map((cut) => cut?.want ?? 0), lengths);
  cuts.forEach((cut, i) => { if (cut) cut.trim = trims[i]; });
  return cuts;
}

/** How far each anchor of `c` cuts, given how far each `wants` to: every cut grows in proportion to its want until
 *  the two cuts on some segment meet. Those two stop there, and the rest grow on into the room left beside them. */
function clampTrims(c: Contour, wants: readonly number[], lengths: readonly number[]): number[] {
  const n = wants.length;
  const trims = wants.map(() => 0);
  const done = wants.map((w) => !(w > 0));
  for (;;) {
    let scale = 1, tight = -1;
    c.segs.forEach((_seg, k) => {
      // On a contour of one segment both ends are the same anchor, whose cut takes its length from each.
      const ends = [k, (k + 1) % n];
      const free = ends.reduce((sum, e) => sum + (done[e] ? 0 : wants[e]), 0);
      if (!(free > 0)) return;
      const taken = ends.reduce((sum, e) => sum + (done[e] ? trims[e] : 0), 0);
      const at = Math.max(0, lengths[k] - taken) / free;
      if (at < scale) { scale = at; tight = k; }
    });
    for (let i = 0; i < n; i++) if (!done[i]) trims[i] = wants[i] * scale;
    if (tight < 0) return trims;
    done[tight] = true;
    done[(tight + 1) % n] = true;
  }
}

/** Every anchor of `path` that can take a corner, with the cut its spec
 *  makes now. */
export function cornerFrames(path: PolygonPath): CornerFrame[] {
  const contours = decodeContours(path);
  const out: CornerFrame[] = [];
  for (const c of contours) {
    const cuts = contourCuts(path, c);
    const n = c.anchors.length;
    cuts.forEach((cut, i) => {
      if (!cut) return;
      const prev = (i - 1 + n) % n;
      const next = (i + 1) % n;
      const inLen = segLength(c.segs[prev]);
      const outLen = segLength(c.segs[i]);
      const room = (len: number, j: number): number => (j === i ? len / 2 : len - Math.min(len, cuts[j]?.trim ?? 0));
      out.push({
        ...cut.frame,
        trim: cut.trim,
        maxTrim: Math.max(0, Math.min(room(inLen, prev), room(outLen, next))),
      });
    });
  }
  return out;
}

/** The frame of the corner at flat anchor `index`, or null when that anchor
 *  cannot take one. A closing line's end finds its start's frame. */
export function cornerFrameAt(path: PolygonPath, index: number): CornerFrame | null {
  return cornerFrames(path).find((f) => f.index === index || f.alias === index) ?? null;
}

/** A path with its corners expanded, and where its anchors came from. */
export interface ResolvedCorners {
  path: PolygonPath;
  /**
   * For each anchor of `path` (each M, L, C, or Q, as `countPathAnchors`
   * counts them), the anchor of the source path it belongs to, in the same
   * numbering. Every point a corner's cut adds belongs to that corner's
   * anchor. Null when each anchor belongs to the one with its own number, as
   * where nothing could be cut.
   */
  anchorSources: Uint32Array | null;
}

const expanded = new WeakMap<PolygonPath, ResolvedCorners>();

/** Forget expanded corners after a caller edits a path in place. */
export function invalidatePathCorners(path: Path): void {
  if (path.kind === 'polygon') expanded.delete(path);
}

/** {@link resolveCorners}, also answering which source anchor each anchor of
 *  the result came from, so an array kept per anchor (`vertexColors`) can be
 *  carried onto it with {@link remapPerAnchor}. */
export function resolveCornersWithSources(path: PolygonPath): ResolvedCorners {
  if (path.corners === undefined) return { path, anchorSources: null };
  const previous = expanded.get(path);
  if (previous !== undefined) return previous;
  const built = hasCorners(path) ? expand(path) : { path: withoutCorners(path), anchorSources: null };
  expanded.set(path, built);
  return built;
}

/**
 * `path` with its corner specs expanded into plain geometry and dropped: each
 * corner is cut `radius` along both edges and spans the cut with its shape's
 * superellipse (`cornerShapePieces`). Each cut is clamped so the cuts on
 * either end of a segment never overlap. A path with no corners comes back
 * as itself, and so does a rect.
 */
export function resolveCorners(path: RectPath): RectPath;
export function resolveCorners(path: PolygonPath): PolygonPath;
export function resolveCorners(path: Path): Path;
export function resolveCorners(path: Path): Path {
  if (path.kind !== 'polygon') return path;
  return resolveCornersWithSources(path).path;
}

/** `values`, `stride` numbers per source anchor, as `stride` per anchor of
 *  the expanded path that `sources` describes. */
export function remapPerAnchor<T>(values: readonly T[], sources: Uint32Array, stride: number): T[] {
  const out = new Array<T>(sources.length * stride);
  for (let i = 0; i < sources.length; i++) {
    for (let k = 0; k < stride; k++) out[i * stride + k] = values[sources[i] * stride + k];
  }
  return out;
}

/** A `PathBuilder` that records, for each anchor it writes, the source anchor `src`. */
class Emitter {
  readonly b = new PathBuilder();
  readonly sources: number[] = [];
  src = 0;
  moveTo(x: number, y: number): void { this.b.moveTo(x, y); this.sources.push(this.src); }
  lineTo(x: number, y: number): void { this.b.lineTo(x, y); this.sources.push(this.src); }
  quadTo(a: number, b: number, x: number, y: number): void {
    this.b.quadTo(a, b, x, y);
    this.sources.push(this.src);
  }
  curveTo(a: number, b: number, c: number, d: number, x: number, y: number): void {
    this.b.curveTo(a, b, c, d, x, y);
    this.sources.push(this.src);
  }
  close(): void { this.b.close(); }
}

function expand(path: PolygonPath): ResolvedCorners {
  const contours = decodeContours(path).map((c) => ({ c, cuts: contourCuts(path, c) }));
  // A spec can sit where no corner can be cut: at an open end, or on a straight run.
  if (!contours.some(({ cuts }) => cuts.some((cut) => cut !== null && cut.trim > 0))) return { path: withoutCorners(path), anchorSources: null };
  const e = new Emitter();
  // The contours are in the path's own space; the expansion is stored measured from its origin again, or from (0, 0)
  // where it has none, as readers place the expansion by the path's own origin. Set even with none, since a builder
  // left alone picks its own origin for a far-out path.
  e.b.setOrigin(path.origin?.x ?? 0, path.origin?.y ?? 0);
  for (const { c, cuts } of contours) emitContour(e, c, cuts);
  const { commands, coords } = e.b.build();
  const renumbered = e.sources.length !== countPathAnchors(path) || e.sources.some((source, i) => source !== i);
  return {
    path: { ...withoutCorners(path), commands, coords },
    anchorSources: renumbered ? Uint32Array.from(e.sources) : null,
  };
}

/** Parameter on segment `k` where the cut at its start ends, and where the
 *  cut at its end begins. */
function segSpan(c: Contour, cuts: readonly (AnchorCut | null)[], k: number): [number, number] {
  const seg = c.segs[k];
  const len = segLength(seg);
  if (len === 0) return [0, 1];
  const t0 = paramAtLength(seg, cuts[k]?.trim ?? 0);
  const t1 = paramAtLength(seg, len - (cuts[(k + 1) % c.anchors.length]?.trim ?? 0));
  return [t0, Math.max(t0, t1)];
}

/** The corner cut at the anchor segment `k` runs into, as the expansion
 *  draws it, or null when that anchor takes none. */
function cutAfter(
  c: Contour, cuts: readonly (AnchorCut | null)[], spans: readonly [number, number][], k: number,
): { cut: AnchorCut; start: Point; end: Point; startT: number; endT: number; pieces: CornerPiece[] } | null {
  const j = (k + 1) % c.anchors.length;
  const cut = cuts[j];
  const next = c.segs[j];
  if (!cut?.spec || cut.trim <= 0 || !next) return null;
  const seg = c.segs[k];
  const start = pointAt(seg, spans[k][1]);
  const end = pointAt(next, spans[j][0]);
  const frame = shapeFrame({ x: cut.frame.x, y: cut.frame.y }, start, tangentAt(seg, spans[k][1]), end, tangentAt(next, spans[j][0]));
  return { cut, start, end, startT: spans[k][1], endT: spans[j][0], pieces: cornerShapePieces(cornerShapeK(cut.spec.shape), frame) };
}

/** One corner of a path as its expansion draws it. */
export interface CornerCut {
  /** Flat anchor index. */
  index: number;
  anchor: Point;
  spec: CornerSpec;
  /** Where the cut leaves the edge into the anchor, and where it rejoins the edge out of it. */
  start: Point;
  end: Point;
  /** The parameters of `start` on the edge into the anchor and of `end` on the edge out of it: 0 at the anchor that
   *  edge opens with, 1 at the one it closes with. */
  startT: number;
  endT: number;
  /** The outline from `start` to `end`. */
  pieces: CornerPiece[];
}

/** Every corner `path` cuts, in path order. */
export function cornerCuts(path: PolygonPath): CornerCut[] {
  if (!hasCorners(path)) return [];
  const out: CornerCut[] = [];
  for (const c of decodeContours(path)) {
    const cuts = contourCuts(path, c);
    const spans = c.segs.map((_s, k) => segSpan(c, cuts, k));
    c.segs.forEach((_seg, k) => {
      const at = cutAfter(c, cuts, spans, k);
      if (!at) return;
      const { frame } = at.cut;
      const { start, end, startT, endT, pieces } = at;
      out.push({ index: frame.index, anchor: { x: frame.x, y: frame.y }, spec: at.cut.spec!, start, end, startT, endT, pieces });
    });
  }
  return out;
}

/** Drawn runs and corner curves in editable segment order. */
export function cornerContourGeometry(path: PolygonPath) {
  return decodeContours(path).map((c) => {
    const cuts = contourCuts(path, c);
    const spans = c.segs.map((_seg, i) => segSpan(c, cuts, i));
    const corners = c.segs.map((_seg, i) => cutAfter(c, cuts, spans, i));
    if (c.closed) corners.unshift(corners.pop() ?? null);
    else corners.unshift(null);
    return {
      anchors: c.anchors,
      runs: c.segs.map((seg, i) => ({ seg, span: spans[i] })),
      corners,
      closingAlias: c.twin !== undefined,
    };
  });
}

function emitContour(b: Emitter, c: Contour, cuts: readonly (AnchorCut | null)[]): void {
  const n = c.anchors.length;
  const spans = c.segs.map((_s, k) => segSpan(c, cuts, k));
  const start = c.closed && c.segs.length > 0 ? pointAt(c.segs[0], spans[0][0]) : c.anchors[0];
  const opening = cuts[0]?.trim ? cuts[0].source : c.sources[0];
  b.src = opening;
  b.moveTo(start.x, start.y);
  c.segs.forEach((seg, k) => {
    const [t0, t1] = spans[k];
    const next = (k + 1) % n;
    const explicitClose = c.closed && next === 0 && seg.source !== undefined && seg.source !== opening;
    b.src = seg.source ?? c.sources[next];
    const closing = c.closed && next === 0 && !cuts[0]?.trim;
    if (explicitClose && t1 <= t0) {
      const p = pointAt(seg, t1);
      b.lineTo(p.x, p.y);
    } else if (t1 > t0 && !(closing && seg.line && seg.source === undefined)) {
      if (seg.line) {
        const p = pointAt(seg, t1);
        b.lineTo(p.x, p.y);
      } else if (seg.quadratic) {
        const { p0, quadratic: q, p3 } = seg;
        let piece = [p0.x, p0.y, q.x, q.y, p3.x, p3.y] as const;
        if (t0 > 0) piece = splitQuadraticAt(...piece, t0)[1];
        if (t1 < 1) piece = splitQuadraticAt(...piece, (t1 - t0) / (1 - t0))[0];
        b.quadTo(piece[2], piece[3], piece[4], piece[5]);
      } else {
        const [c1, c2, p3] = subCubic(seg, t0, t1);
        b.curveTo(c1.x, c1.y, c2.x, c2.y, p3.x, p3.y);
      }
    }
    const at = cutAfter(c, cuts, spans, k);
    if (!at) return;
    b.src = at.cut.source;
    const pieces = [...at.pieces];
    // A closing line that ends where the contour started is drawn by the close.
    if ((k + 1) % n === 0 && pieces.at(-1)?.kind === 'line') pieces.pop();
    for (const piece of pieces) {
      if (piece.kind === 'line') b.lineTo(piece.to.x, piece.to.y);
      else b.curveTo(piece.c1.x, piece.c1.y, piece.c2.x, piece.c2.y, piece.to.x, piece.to.y);
    }
  });
  if (c.closed) b.close();
}

/** The frame a corner's shape spans: from `p1` to `p2`, around where the two
 *  edges' tangents there meet. That is the anchor itself between straight
 *  edges; between curves it keeps every convex shape tangent to both. Where
 *  the tangents meet behind `p1` or past `p2`, a shape through there would
 *  turn back on an edge, so it spans the anchor instead. */
function shapeFrame(v: Point, p1: Point, t1: Point | null, p2: Point, t2: Point | null): CornerShapeFrame {
  const outer = t1 && t2 ? tangentMeet(p1, t1, p2, t2) : null;
  const chord = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const far = !outer || Math.hypot(outer.x - v.x, outer.y - v.y) > 4 * chord;
  return { start: p1, end: p2, outer: far ? v : outer };
}

/** Where the line on from `a` along `ta` meets the one into `b` along `tb`,
 *  or null when they are parallel or meet behind `a` or past `b`. */
function tangentMeet(a: Point, ta: Point, b: Point, tb: Point): Point | null {
  const den = ta.x * tb.y - ta.y * tb.x;
  if (Math.abs(den) < 1e-9) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  const s = (dx * tb.y - dy * tb.x) / den;
  const u = (dx * ta.y - dy * ta.x) / den;
  if (s < 0 || u > 0) return null;
  return { x: a.x + ta.x * s, y: a.y + ta.y * s };
}
