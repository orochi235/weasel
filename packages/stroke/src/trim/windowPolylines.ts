import {
  closingAnchor, curveBefore, lerp, pathLengthTable, type CurvePosition, type CurveSpan, type LengthRun, type Path,
} from '@weasel-js/geom';
import { anchorParamsBetween, cutPolyline, type Polyline, polylineAtCurve, type PolylinePlace } from '@weasel-js/geom/tessellate';
import type { StrokeTrim } from '@weasel-js/paint';
import { polylinesLength } from '../tessellate/dash';
import { endsOnClose } from '../tessellate/nib';
import { spanRuns, trimSpan } from './trimSpan';

const EPS = 1e-9;

/** One visible run of a trimmed stroke. */
export interface WindowedRun {
  /** Open wherever the window cut it, with widths, offsets and anchor params
   *  interpolated at the cuts; a closed subpath the window covers whole stays closed. */
  polyline: Polyline;
  /** Taken from a closed subpath, so it takes no start or end marker. */
  fromClosed: boolean;
  /** How far along its subpath the run starts, in the polyline's own measure: the
   *  dash phase that keeps a pattern where the untrimmed stroke puts it. 0 when uncut at the start. */
  dashPhase: number;
}

/**
 * The parts of `polylines` that `span` draws, one run per subpath it touches,
 * in pen order, each cut on the exact curve point its position names. `runs`
 * is the path's `pathLengthTable` runs, for the curves' control points; the
 * polylines may be any flattening of that path, or a straight-edged copy of it
 * moved elsewhere. A run the window leaves uncut is the input polyline itself,
 * and one it cuts within a bend too small for the flattening to keep is a
 * straight piece between the two curve points.
 */
export function windowPolylines(
  polylines: readonly Polyline[], span: CurveSpan, runs?: readonly LengthRun[],
): WindowedRun[] {
  const out: WindowedRun[] = [];
  const first = Math.max(span.from.run, 0), last = Math.min(span.to.run, polylines.length - 1);
  const place = (r: number, at: CurvePosition) => polylineAtCurve(polylines[r], at.segment, at.t, runs?.[r]);
  const isDot = (r: number) => r >= 0 && r < polylines.length && polylinesLength([polylines[r]]) <= EPS;
  const [r0, r1] = spanRuns(
    first, last,
    first <= last && place(first, span.from).length <= EPS,
    first <= last && polylinesLength([polylines[last]]) - place(last, span.to).length <= EPS,
    isDot,
  );
  for (let r = r0; r <= r1; r++) {
    const pl = polylines[r];
    const total = polylinesLength([pl]);
    if (total <= EPS) {
      out.push({ polyline: pl, fromClosed: pl.closed, dashPhase: 0 });
      continue;
    }
    const head = r === span.from.run ? place(r, span.from) : null;
    const tail = r === span.to.run ? place(r, span.to) : null;
    const lo = head?.length ?? 0;
    const hi = tail?.length ?? total;
    if (hi - lo <= EPS) {
      const polyline = shortStretch(pl, span, head, tail);
      if (polyline) out.push({ polyline, fromClosed: pl.closed, dashPhase: lo });
      continue;
    }
    if (pl.closed && lo <= EPS && total - hi <= EPS) {
      out.push({ polyline: pl, fromClosed: true, dashPhase: 0 });
      continue;
    }
    const base = pl.closed ? opened(pl) : pl;
    const cut = cutPolyline(base, lo, hi);
    if (!cut) continue;
    let dashPhase = lo;
    if (cut !== base) {
      // The chord a cut lands on only passes near the curve; the curve's own point ends the run.
      const q = cut.points;
      const k = q.length - 2;
      if (head && lo > 0) {
        // The first chord changes length with its start, so the phase is set by the first vertex kept,
        // which must fall in the pattern where the untrimmed stroke puts it.
        const next = (x: number, y: number) => (k >= 2 ? Math.hypot(q[2] - x, q[3] - y) : 0);
        dashPhase = Math.max(0, lo + next(q[0], q[1]) - next(head.x, head.y));
        [q[0], q[1]] = [head.x, head.y];
      }
      if (tail && total - hi > 0) [q[k], q[k + 1]] = [tail.x, tail.y];
    }
    out.push({ polyline: cut, fromClosed: pl.closed, dashPhase });
  }
  return out;
}

/** A trim resolved on a path and applied to a flattening of it. */
export interface TrimWindow {
  /** Where the trim cuts, on the path's corner-resolved outline. */
  span: CurveSpan;
  /** The path's `pathLengthTable` runs, which carry its curves' control points. */
  runs: readonly LengthRun[];
  /** What the window leaves of the flattening. */
  windowed: WindowedRun[];
}

/**
 * `trim` resolved on `path` and cut out of `polylines`, a flattening of its
 * corner-resolved outline in world space: the one sequence the ribbon and the
 * marker heads both run, so they cut at the same points. Null when it draws nothing.
 */
export function windowTrim(polylines: readonly Polyline[], path: Path, trim: StrokeTrim): TrimWindow | null {
  const span = trimSpan(path, trim);
  if (!span) return null;
  const { runs } = pathLengthTable(path);
  return { span, runs, windowed: windowPolylines(polylines, span, runs) };
}

/**
 * What `span` draws of `pl` where its two ends there come out at one length, or
 * in reverse: the straight piece between the curve points, which lie in a bend
 * smaller than the flattening's tolerance. `head` and `tail` are where the span
 * starts and ends, null for the end of `pl` it passes. Null when it is empty.
 */
export function shortStretch(
  pl: Polyline, span: CurveSpan, head: PolylinePlace | null, tail: PolylinePlace | null,
): Polyline | null {
  const line = pl.closed ? opened(pl) : pl;
  const p = line.points;
  const a = head ?? { length: 0, x: p[0], y: p[1] };
  const b = tail ?? { length: Infinity, x: p[p.length - 2], y: p[p.length - 1] };
  const drawn = head && tail ? curveBefore(span.from, span.to, EPS) : Math.hypot(b.x - a.x, b.y - a.y) > EPS;
  if (!drawn) return null;
  const from = chordAt(line, a.length), to = chordAt(line, b.length);
  const ends = <T>(read: (at: ChordPlace) => T): [T, T] => [read(from), read(to)];
  const { anchorA: A, anchorB: B, anchorT: T, widths: W, offsets: O } = line;
  const params = ends(({ i, f }) => (A && B && T ? anchorParamsBetween(A[i], B[i], T[i], A[i + 1], B[i + 1], T[i + 1], f) : [0, 0, 0]));
  const along = (xs: Float32Array) => Float32Array.from(ends(({ i, f }) => lerp(xs[i], xs[i + 1], f)));
  return {
    points: [a.x, a.y, b.x, b.y],
    ...(line.origin ? { origin: line.origin } : {}),
    closed: false,
    anchorA: Uint32Array.from(params, (v) => v[0]),
    anchorB: Uint32Array.from(params, (v) => v[1]),
    anchorT: Float32Array.from(params, (v) => v[2]),
    ...(W ? { widths: along(W) } : {}),
    ...(O ? { offsets: along(O) } : {}),
  };
}

/** A place on a polyline: `f` of the way along the chord from point `i`. */
interface ChordPlace { i: number; f: number }

/** Where open `pl`, of two points or more, is at `length`, its end past that. */
function chordAt(pl: Polyline, length: number): ChordPlace {
  const p = pl.points;
  let at = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const chord = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
    if (chord > 0 && length <= at + chord) return { i: i / 2, f: (length - at) / chord };
    at += chord;
  }
  return { i: p.length / 2 - 2, f: 1 };
}

/** `pl` with its closing edge drawn out: the first point repeated at the end,
 *  as the anchor the closing edge reaches, or the closing sample already
 *  there (`endsOnClose`), which carries that anchor's own width. */
export function opened(pl: Polyline): Polyline {
  const n = pl.points.length / 2;
  const { anchorA: A, anchorB: B, anchorT: T, widths: W, offsets: O } = pl;
  const end = closingAnchor(pl) ?? A?.[0] ?? 0;
  const ends = endsOnClose(pl);
  const grow = <F extends Uint32Array | Float32Array>(a: F, v: number): F => {
    if (ends) return a.slice() as F;
    const g = new (a.constructor as new (len: number) => F)(n + 1);
    g.set(a);
    g[n] = v;
    return g;
  };
  return {
    points: ends ? pl.points.slice() : [...pl.points, pl.points[0], pl.points[1]],
    ...(pl.origin ? { origin: pl.origin } : {}),
    closed: false,
    anchorA: grow(A ?? new Uint32Array(n), end),
    anchorB: grow(B ?? new Uint32Array(n), end),
    anchorT: grow(T ?? new Float32Array(n), 0),
    ...(W ? { widths: grow(W, W[0]) } : {}),
    ...(O ? { offsets: grow(O, O[0]) } : {}),
  };
}
