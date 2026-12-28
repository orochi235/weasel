import { forEachSegment, pathCommandCoordCount, PATH_M, PATH_L, PATH_Z, PATH_C, PATH_Q } from '../commands';
import { resolveCorners } from '../paths/corners';
import { rectToContour } from '../box';
import { DEFAULT_FLATTEN_TOLERANCE, flattenCubicWithArcLen, flattenQuadraticWithArcLen, type SymmetricMap2 } from '../flatten';
import type { Path, PolygonPath, RectPath } from '../path';

/**
 * The anchor id of a path's implicit start: where a path that opens with a
 * drawing command rather than an `M` starts. No command authored the point, so
 * no per-anchor array holds a value for it; {@link anchorSlot} says which
 * entry stands in.
 */
export const IMPLICIT_ANCHOR = 0xffffffff;

/** The index of a per-anchor array (colors, widths) that answers for anchor
 *  `id`. Only the first subpath can open with no `M`, so the implicit start reads
 *  as anchor 0, the end of the first segment it starts. */
export function anchorSlot(id: number): number {
  return id === IMPLICIT_ANCHOR ? 0 : id;
}

/** One contour of a path, flattened to straight segments. */
export interface Polyline {
  /** Interleaved x,y vertices (length = 2 × point count). */
  points: number[];
  /** The point `points` are measured from, as `PolygonPath.origin`, which a
   *  polyline of such a path carries. Absent is `(0, 0)`. */
  origin?: { readonly x: number; readonly y: number };
  /** Whether the contour was closed (ends with Z, or is a RectPath). */
  closed: boolean;
  /** For each point, the previous anchor index. Anchor-aligned points set A === B.
   *  Absent, every point is an anchor, so a polyline that subdivides a curve
   *  has to carry all three arrays. */
  anchorA?: Uint32Array;
  /** For each point, the next anchor index. */
  anchorB?: Uint32Array;
  /** For each point, the arc-length fraction along (A, B). 0 at anchor A; for anchor-aligned, set to 0. */
  anchorT?: Float32Array;
  /** A closed contour's last anchor when it repeated the first point and was
   *  dropped for that; the closing edge ends at it. The first of
   *  `closeAnchors` where there are several. */
  closeAnchor?: number;
  /** Every anchor dropped off a closed contour's end for repeating its first
   *  point, in drawing order. Each one past the first ends a segment that
   *  starts there too, such as a loop too small for the flattening to keep. */
  closeAnchors?: readonly number[];
  /** Per-point stroke width, populated by the tessellator when the Stroke
   *  carries `vertexWidths`. Undefined means uniform `Stroke.width`. */
  widths?: Float32Array;
  /** Per-point distance the ribbon's middle sits off the path toward the
   *  normal `(−dy, dx)` of the direction of travel: half the right edge's
   *  distance less the left's. Set alongside `widths` only when the two sides
   *  differ somewhere; undefined means centered. */
  offsets?: Float32Array;
  /** Per point, 1 where a stroke's join there bevels for the taper of the segments meeting at it, 0 where it does
   *  not: decided once on the whole line, so a piece cut from it, whose segments taper less, keeps each join's
   *  shape. Carried through every cut, a new cut end taking 0, as it has no join. Undefined where no join bevels for
   *  its taper. */
  bevels?: Uint8Array;
}

/** A polyline's three anchor arrays. */
export interface PolylineAnchors {
  anchorA: Uint32Array;
  anchorB: Uint32Array;
  anchorT: Float32Array;
}

/** `pl`'s anchor arrays, each that is absent read as {@link Polyline} says: every point its own anchor, so A and B
 *  are its index and t is 0. The arrays present are `pl`'s own, not copies. */
export function polylineAnchors(pl: Polyline): PolylineAnchors {
  const n = pl.points.length / 2;
  const own = (): Uint32Array => Uint32Array.from({ length: n }, (_, i) => i);
  return {
    anchorA: pl.anchorA ?? own(),
    anchorB: pl.anchorB ?? own(),
    anchorT: pl.anchorT ?? new Float32Array(n),
  };
}

/** Options for `extractPolylines`. */
export interface ExtractOptions {
  flattenTolerance?: number;
  /** How far out from the path its outermost edge sits, as a stroke's half
   *  width does. Flattening keeps that edge within `flattenTolerance` of the
   *  true one too. Unset, only the path itself is. */
  offset?: number;
  /** The space `offset` is a distance in, as the symmetric map taking the
   *  path's coordinates there: each edge sits `offset` out along the normal
   *  taken in that space, and its error is held to `flattenTolerance` once
   *  mapped back. Unset, the path's own coordinates. */
  offsetSpace?: SymmetricMap2;
}

/** Flatten each contour of a path to a straight-segment polyline, carrying the
 *  anchor parameterization per point. A rect yields one closed contour. Anchor
 *  ids number the path with its corners cut, as `resolveCornersWithSources`
 *  answers it; map them through its `anchorSources` for the authored ones. */
export function extractPolylines(path: Path, opts: ExtractOptions = {}): Polyline[] {
  if (path.kind === 'rect') return [extractRect(path)];
  return extractPolygon(resolveCorners(path), opts);
}

function extractRect(p: RectPath): Polyline {
  const { x, y, width: w, height: h } = p;
  return {
    points: Array.from(rectToContour(x, y, w, h)),
    closed: true,
    anchorA: new Uint32Array([0, 1, 2, 3]),
    anchorB: new Uint32Array([0, 1, 2, 3]),
    anchorT: new Float32Array([0, 0, 0, 0]),
  };
}


/** The polylines of one path as they are built: the contour being appended to, and its per-point anchors. */
interface ContourBuilder {
  /** Commit the open contour, if any, and open an empty one. */
  begin(): void;
  /** The open contour's interleaved points, for a flattener to append to. */
  points(): number[];
  /** Append a point sitting on `anchor`. */
  pushAnchor(x: number, y: number, anchor: number): void;
  /**
   * Fill anchorA/B/T for each point a curve just appended from `segStart`: interior points
   * interpolate (`from` → `to`), and the final point is pinned to `to` so the draw-time lerp
   * returns anchor B's color exactly.
   */
  pushCurveAnchors(segStart: number, arcAccum: number[], total: number, from: number, to: number): void;
  /** Mark the open contour closed, dropping a last point that repeats its first. */
  close(): void;
  /** Commit the open contour and answer every contour built. */
  finish(): Polyline[];
}

function createContourBuilder(origin: Polyline['origin']): ContourBuilder {
  const out: Polyline[] = [];
  let pts: number[] | null = null;
  let aA: number[] | null = null;
  let aB: number[] | null = null;
  let aT: number[] | null = null;
  let current: Polyline | null = null;
  let dropped: number[] = [];

  const commit = (target: Polyline): void => {
    if (!pts || !aA || !aB || !aT) return;
    target.anchorA = new Uint32Array(aA);
    target.anchorB = new Uint32Array(aB);
    target.anchorT = new Float32Array(aT);
    if (dropped.length > 0) {
      target.closeAnchor = dropped[0];
      target.closeAnchors = dropped;
    }
    dropped = [];
  };

  return {
    begin() {
      if (current) commit(current);
      pts = [];
      aA = [];
      aB = [];
      aT = [];
      current = { points: pts, closed: false, ...(origin ? { origin } : {}) };
      out.push(current);
    },
    points: () => pts!,
    pushAnchor(x, y, anchor) {
      pts!.push(x, y);
      aA!.push(anchor);
      aB!.push(anchor);
      aT!.push(0);
    },
    pushCurveAnchors(segStart, arcAccum, total, from, to) {
      for (let k = 0; k < arcAccum.length; k++) {
        aA!.push(from);
        aB!.push(to);
        aT!.push(total > 0 ? arcAccum[k] / total : 0);
      }
      const lastIdx = (segStart + arcAccum.length) - 1;
      aA![lastIdx] = to;
      aB![lastIdx] = to;
      aT![lastIdx] = 0;
    },
    close() {
      if (!current || current.closed) return;
      current.closed = true;
      if (pts && aA && aB && aT) dropped = dropDuplicateClosingPoint(pts, aA, aB, aT);
    },
    finish() {
      if (current) commit(current);
      return out;
    },
  };
}

/** Whether the subpath that command `i` belongs to ends in a `Z`. */
function closesAfter(commands: PolygonPath['commands'], i: number): boolean {
  for (let j = i + 1; j < commands.length && commands[j] !== PATH_M; j++) {
    if (commands[j] === PATH_Z) return true;
  }
  return false;
}

/** Whether every point of `points` is its first, so nothing drawn yet has length. */
function allAtStart(points: readonly number[]): boolean {
  return points.every((v, k) => v === points[k % 2]);
}

/** Whether the pen, at (`x`, `y`) once command `i` is drawn, draws nothing with length before its subpath ends open. */
function endsOpenAfter({ commands, coords }: PolygonPath, i: number, coordIdx: number, x: number, y: number): boolean {
  const count = pathCommandCoordCount(commands[i]);
  if (count === undefined) return false;
  let at = coordIdx + count;
  for (let j = i + 1; j < commands.length && commands[j] !== PATH_M; j++) {
    if (commands[j] === PATH_Z) return false;
    const next = pathCommandCoordCount(commands[j]);
    if (next === undefined) return false;
    for (const end = at + next; at < end; at += 2) {
      if (coords[at] !== x || coords[at + 1] !== y) return false;
    }
  }
  return true;
}

function extractPolygon(p: PolygonPath, opts: ExtractOptions): Polyline[] {
  const tolerance = opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE;
  const { commands, coords } = p;
  const b = createContourBuilder(p.origin);
  // Anchors are numbered globally (across all contours) in command-stream order.
  let anchorCounter = 0;
  let prevAnchor = -1;
  // The anchor a subpath opened by a bare drawing command starts from: before any M, a point no command authored.
  let startAnchor = IMPLICIT_ANCHOR;

  forEachSegment(commands, coords, (cmd, coordIdx, prevX, prevY, i, opensSubpath) => {
    if (opensSubpath) {
      b.begin();
      b.pushAnchor(prevX, prevY, startAnchor);
      prevAnchor = startAnchor;
    }
    // Whether a curve here starts or ends its contour with nothing joined to it.
    const startOpen = (): boolean => allAtStart(b.points()) && !closesAfter(commands, i);
    const endOpen = (x: number, y: number): boolean => endsOpenAfter(p, i, coordIdx, x, y);
    switch (cmd) {
      case PATH_M:
      case PATH_L: {
        if (cmd === PATH_M) {
          b.begin();
          startAnchor = anchorCounter;
        }
        b.pushAnchor(coords[coordIdx], coords[coordIdx + 1], anchorCounter);
        prevAnchor = anchorCounter;
        anchorCounter++;
        break;
      }
      case PATH_Q: {
        const segStart = b.points().length / 2;
        const arcAccum: number[] = [];
        const total = flattenQuadraticWithArcLen(
          prevX, prevY,
          coords[coordIdx], coords[coordIdx + 1],
          coords[coordIdx + 2], coords[coordIdx + 3],
          tolerance, b.points(), arcAccum, opts.offset, startOpen(), endOpen(coords[coordIdx + 2], coords[coordIdx + 3]), opts.offsetSpace,
        );
        b.pushCurveAnchors(segStart, arcAccum, total, prevAnchor, anchorCounter);
        prevAnchor = anchorCounter;
        anchorCounter++;
        break;
      }
      case PATH_C: {
        const segStart = b.points().length / 2;
        const arcAccum: number[] = [];
        const total = flattenCubicWithArcLen(
          prevX, prevY,
          coords[coordIdx], coords[coordIdx + 1],
          coords[coordIdx + 2], coords[coordIdx + 3],
          coords[coordIdx + 4], coords[coordIdx + 5],
          tolerance, b.points(), arcAccum, opts.offset, startOpen(), endOpen(coords[coordIdx + 4], coords[coordIdx + 5]), opts.offsetSpace,
        );
        b.pushCurveAnchors(segStart, arcAccum, total, prevAnchor, anchorCounter);
        prevAnchor = anchorCounter;
        anchorCounter++;
        break;
      }
      case PATH_Z:
        b.close();
        break;
      default:
        throw new Error(`extractPolylines: unknown command code ${cmd}`);
    }
  }, { x: 0, y: 0 });

  return b.finish();
}


/**
 * A closed contour's last point repeating its first leaves a zero-length
 * closing segment, which the stroker discards along with the wrap-around
 * join it should have carried, notching the ribbon at the contour's start.
 * Every font outline serialized by opentype.js is written this way, and a
 * straight closing edge written out as a curve (`anchorsToPath`, where the
 * last anchor sits on the first) repeats it twice. Exact equality is the right
 * test: the duplicate is a re-emission of the same number, and a near-miss is
 * a genuine (if tiny) segment the author asked for. Answers the anchors
 * dropped, in drawing order.
 */
function dropDuplicateClosingPoint(pts: number[], aA: number[], aB: number[], aT: number[]): number[] {
  const anchors: number[] = [];
  for (let n = pts.length / 2; n >= 2 && pts[0] === pts[(n - 1) * 2] && pts[1] === pts[(n - 1) * 2 + 1]; n--) {
    if (aA[n - 1] === aB[n - 1]) anchors.push(aA[n - 1]);
    pts.length -= 2;
    aA.length -= 1;
    aB.length -= 1;
    aT.length -= 1;
  }
  return anchors.reverse();
}
