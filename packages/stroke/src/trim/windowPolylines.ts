import {
  closingAnchor, pathLengthTable, type CurvePosition, type CurveSpan, type LengthRun, type Path,
} from '@weasel-js/geom';
import { cutPolyline, type Polyline, polylineAtCurve } from '@weasel-js/geom/tessellate';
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
 * moved elsewhere. A run the window leaves uncut is the input polyline itself.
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
    if (hi - lo <= EPS) continue;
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
