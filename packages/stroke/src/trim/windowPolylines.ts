import {
  closingAnchor, curveBefore, lengthTable, lerp, pathLengthTable, type CurvePosition, type CurveSpan, type LengthRun,
  type LengthTable, type Path,
} from '@weasel-js/geom';
import {
  anchorParamsBetween, cutPolyline, type Polyline, polylineAnchors, polylineAtCurve, type PolylinePlace,
} from '@weasel-js/geom/tessellate';
import type { StrokeTrim } from '@weasel-js/paint';
import { polylinesLength } from '../tessellate/dash';
import { endsOnClose } from '../tessellate/nib';
import { spanReach, trimSpan } from './trimSpan';

const EPS = 1e-9;

/** One visible run of a trimmed stroke. */
export interface WindowedRun {
  /** Open wherever the window cut it, with widths, offsets and anchor params
   *  interpolated at the cuts; a closed subpath the window covers whole stays closed. */
  polyline: Polyline;
  /** Taken from a closed subpath, so it takes no start or end marker. */
  fromClosed: boolean;
  /** How far into its subpath's pattern the run starts, in the polyline's own measure: the dash phase that keeps
   *  the pattern where the untrimmed stroke puts it. 0 when uncut at the start. Where the exact cut lies farther
   *  from the first vertex kept than the subpath's start does, it is negative. */
  dashPhase: number;
  /** Whether a cut, not the subpath's own start, begins the run. */
  cutAtStart: boolean;
}

/**
 * The parts of `polylines` that `span` draws, one run per subpath it touches,
 * in pen order, each cut on the exact curve point its position names. `table`
 * is the path's `pathLengthTable`, which carries the curves' control points and
 * answers what the span reaches (`spanReach`): which runs are dots, and whether
 * a cut is at a run's very start or end, which a flattening's projected lengths
 * cannot tell. Left out, the polylines are measured as they stand, as the
 * path. The polylines may be any flattening of that path, or a straight-edged
 * copy of it moved elsewhere. A run the window leaves uncut is the input
 * polyline itself, and one it cuts within a bend too small for the flattening
 * to keep is a straight piece between the two curve points.
 */
export function windowPolylines(
  polylines: readonly Polyline[], span: CurveSpan, table?: LengthTable,
): WindowedRun[] {
  const out: WindowedRun[] = [];
  const runs = table?.runs;
  const reach = spanReach(table ?? lengthTable(polylines, 2), span);
  const place = (r: number, at: CurvePosition) => polylineAtCurve(polylines[r], at.segment, at.t, runs?.[r]);
  const r0 = Math.max(reach.runs[0], 0), r1 = Math.min(reach.runs[1], polylines.length - 1);
  for (let r = r0; r <= r1; r++) {
    const pl = polylines[r];
    const total = polylinesLength([pl]);
    const head = r === span.from.run && !reach.atStart ? place(r, span.from) : null;
    const tail = r === span.to.run && !reach.atEnd ? place(r, span.to) : null;
    // A dot, or a run the window covers whole, is drawn as it stands, though its flattening has no length.
    if (reach.isDot(r) || (!head && !tail && (pl.closed || total <= EPS))) {
      out.push({ polyline: pl, fromClosed: pl.closed, dashPhase: 0, cutAtStart: false });
      continue;
    }
    const lo = head?.length ?? 0;
    const hi = tail?.length ?? total;
    if (hi - lo <= EPS) {
      // Both ends' curve points, a run's own end included, so the stretch is drawn where the positions hold length.
      const ends = (at: CurvePosition, own: boolean) => (own ? place(r, at) : null);
      const polyline = shortStretch(pl, span, head ?? ends(span.from, r === span.from.run), tail ?? ends(span.to, r === span.to.run));
      if (polyline) out.push({ polyline, fromClosed: pl.closed, dashPhase: lo, cutAtStart: head !== null });
      continue;
    }
    const base = pl.closed ? opened(pl) : pl;
    const cut = cutPolyline(base, lo, hi);
    if (!cut) continue;
    if (!head && !tail) {
      out.push({ polyline: cut, fromClosed: pl.closed, dashPhase: 0, cutAtStart: false });
      continue;
    }
    // The chord a cut lands on only passes near the curve; the curve's own point ends the run, even where the cut
    // projects onto the chord's very end and leaves it uncut there.
    const q = cut.points.slice();
    const k = q.length - 2;
    if (head) [q[0], q[1]] = [head.x, head.y];
    if (tail) [q[k], q[k + 1]] = [tail.x, tail.y];
    const dashPhase = head ? phaseAt(base, lo, head) : 0;
    out.push({ polyline: { ...cut, points: q }, fromClosed: pl.closed, dashPhase, cutAtStart: head !== null });
  }
  return out;
}

/**
 * The dash phase of a run cut from open `base` at `lo` along it, starting on the curve point `head`: the one
 * that puts the first vertex of `base` past the cut where the untrimmed stroke puts it in the pattern, since the
 * chord into it changes length with its start. Taken from `base`, so it is the same wherever the run ends; it may
 * be negative. Past the last vertex, `lo` itself.
 */
function phaseAt(base: Polyline, lo: number, head: PolylinePlace): number {
  const p = base.points;
  let at = 0;
  for (let i = 1; i < p.length / 2; i++) {
    at += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    if (at > lo + EPS) return at - Math.hypot(p[i * 2] - head.x, p[i * 2 + 1] - head.y);
  }
  return lo;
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
  const table = pathLengthTable(path);
  return { span, runs: table.runs, windowed: windowPolylines(polylines, span, table) };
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
  const { widths: W, offsets: O, bevels: V } = line;
  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(line);
  const params = ends(({ i, f }) => anchorParamsBetween(A[i], B[i], T[i], A[i + 1], B[i + 1], T[i + 1], f));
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
    // Two cut ends, and no join between them.
    ...(V ? { bevels: new Uint8Array(2) } : {}),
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
  const { widths: W, offsets: O, bevels: V } = pl;
  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(pl);
  const end = closingAnchor(pl) ?? A[0] ?? 0;
  const ends = endsOnClose(pl);
  const grow = <F extends Uint32Array | Float32Array | Uint8Array>(a: F, v: number): F => {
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
    anchorA: grow(A, end),
    anchorB: grow(B, end),
    anchorT: grow(T, 0),
    ...(W ? { widths: grow(W, W[0]) } : {}),
    ...(O ? { offsets: grow(O, O[0]) } : {}),
    // The seam's join, repeated at the end, is point 0's.
    ...(V ? { bevels: grow(V, V[0]) } : {}),
  };
}
