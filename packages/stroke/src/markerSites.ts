/**
 * Where a stroke's markers sit and which way they point.
 *
 * Computed from the polyline before any head's inset is cut from it. A head
 * with no inset sits on the line's end; one the line stops short of sits on
 * the cut, pointing along the line there.
 */

import { lerp } from '@weasel-js/geom';
import { type Polyline, trimPolyline } from '@weasel-js/geom/tessellate';

/** One marker placement, in the polyline's own coordinates. */
export interface MarkerSite {
  x: number;
  y: number;
  /** Radians. The direction the marker's +X axis should point — outward at a
   *  start or end, along the bisector at an interior vertex. */
  angle: number;
  role: 'start' | 'mid' | 'end';
}

/** How far the line stops short of the start and end heads, in the polyline's units. */
export interface MarkerSiteInsets {
  start?: number;
  end?: number;
}

/** Which marker roles to place. `start` and `end` are ignored on a closed polyline,
 *  and on a run cut from one. */
export interface MarkerSiteRequest {
  start: boolean;
  mid: boolean;
  end: boolean;
  /** A fixed angle, radians, the start head points at instead of along the line (a marker's numeric `orient`).
   *  A seated head turns about its back on the cut, so its anchor sits `inset` out along this angle. */
  startAngle?: number;
  /** The same for the end head. */
  endAngle?: number;
}

const EPS = 1e-9;
/** A line that never leaves its first point has no direction; SVG orients its heads along x. */
const X_AXIS = { x: 1, y: 0 };

/** Unit direction from point `i` to point `j`, or null if they coincide. */
function dir(pl: Polyline, i: number, j: number): { x: number; y: number } | null {
  const dx = pl.points[j * 2] - pl.points[i * 2];
  const dy = pl.points[j * 2 + 1] - pl.points[i * 2 + 1];
  const len = Math.hypot(dx, dy);
  if (len < EPS) return null;
  return { x: dx / len, y: dy / len };
}

/** The first index after `i` whose point differs from `i`'s. */
function nextDistinct(pl: Polyline, i: number, n: number): number {
  for (let k = i + 1; k < n; k++) if (dir(pl, i, k)) return k;
  return -1;
}
/** The first index from 0 whose point differs from `i`'s, for a closed polyline wrapping past its end. */
function nextDistinctFromStart(pl: Polyline, i: number): number {
  for (let k = 0; k < i; k++) if (dir(pl, i, k)) return k;
  return -1;
}
function prevDistinct(pl: Polyline, i: number): number {
  for (let k = i - 1; k >= 0; k--) if (dir(pl, k, i)) return k;
  return -1;
}

/**
 * Where each requested marker sits on `pl` and the angle it points at.
 * Mid sites fall only on authored vertices, one each, never on flattened curve samples,
 * and need the polyline to carry anchor data; without it no mid sites are returned.
 * `sources` maps `pl`'s anchors, which number a path with its corners cut, to the authored
 * ones (`resolveCornersWithSources`' `anchorSources`); null, each anchor is authored. A vertex
 * whose corner is cut has its site on the drawn cut, halfway along it, pointing along the
 * bisector of the directions entering and leaving the cut.
 * `pl`'s first vertex is never a mid site, nor an open `pl`'s last, so a trimmed run's ends are ends,
 * and nor is a cut corner the run starts or ends inside.
 * `fromClosed` marks an open run cut from a closed subpath, which takes no start or end site.
 * A head the line stops `insets` short of is seated on the shortened line: its back on the
 * line's cut end and its axis along the line there, so a curving shaft enters the back of the
 * head square. Its tip then sits `inset` past the cut, along that axis; a head held at a fixed
 * angle (`startAngle`, `endAngle`) keeps its back on the cut and points its axis that way. Both ends are cut
 * together, as the ribbon cuts them, so where the insets eat the whole run both heads sit on
 * the line's own ends.
 */
export function markerSites(
  pl: Polyline,
  want: MarkerSiteRequest,
  fromClosed = pl.closed,
  insets: MarkerSiteInsets = {},
  sources: Uint32Array | null = null,
): MarkerSite[] {
  const start = insets.start ?? 0, end = insets.end ?? 0;
  const cut = start > 0 || end > 0 ? trimPolyline(pl, Math.max(start, 0), Math.max(end, 0)) : pl;
  return markerSitesOnCut(pl, want, fromClosed, insets, cut, sources);
}

/**
 * {@link markerSites}, with the line both insets cut, `cut`, given: `null` where the insets
 * consume the whole run, and then both heads sit on the line's own ends, as when nothing is cut.
 * A caller that trims each end in a space of its own measures `cut` there.
 */
export function markerSitesOnCut(
  pl: Polyline,
  want: MarkerSiteRequest,
  fromClosed: boolean,
  insets: MarkerSiteInsets,
  cut: Polyline | null,
  sources: Uint32Array | null = null,
): MarkerSite[] {
  const out: MarkerSite[] = [];
  const n = pl.points.length / 2;
  if (n < 2) return out;

  // A line the trim left whole, a closed one, gives no cut end to seat on.
  const seatOn = cut === pl ? null : cut;
  if (want.start && !fromClosed) {
    const seat = seated(seatOn, insets.start ?? 0, 'start', want.startAngle);
    if (seat) {
      // Reversed, so a start head points away from the line body the way an
      // end head does. SVG spells this `auto-start-reverse`; here it is the
      // only behavior.
      out.push({ ...seat, role: 'start' });
    } else {
      const j = nextDistinct(pl, 0, n);
      const d = j >= 0 ? dir(pl, 0, j)! : X_AXIS;
      out.push({ x: pl.points[0], y: pl.points[1], angle: want.startAngle ?? Math.atan2(-d.y, -d.x), role: 'start' });
    }
  }

  if (want.mid) out.push(...midSites(pl, sources));

  if (want.end && !fromClosed) {
    const seat = seated(seatOn, insets.end ?? 0, 'end', want.endAngle);
    if (seat) {
      out.push({ ...seat, role: 'end' });
    } else {
      const last = n - 1;
      const p = prevDistinct(pl, last);
      const d = p >= 0 ? dir(pl, p, last)! : X_AXIS;
      out.push({ x: pl.points[last * 2], y: pl.points[last * 2 + 1], angle: want.endAngle ?? Math.atan2(d.y, d.x), role: 'end' });
    }
  }

  return out;
}

/** Where a head the line stops `inset` short of at `end` goes, and the angle it points at: its back on `cut`'s
 *  end, the line with both ends stopped short, and its anchor `inset` out from there along that angle, which is
 *  `fixed` where given and otherwise the line's outward direction there. `null` with no inset, or when the insets
 *  eat the whole line. */
function seated(
  cut: Polyline | null, inset: number, end: 'start' | 'end', fixed: number | undefined,
): { x: number; y: number; angle: number } | null {
  if (!(inset > 0) || cut === null) return null;
  const m = cut.points.length / 2;
  let back: number, d: { x: number; y: number } | null;
  if (end === 'end') {
    const p = prevDistinct(cut, m - 1);
    back = m - 1;
    d = p >= 0 ? dir(cut, p, m - 1) : null;
  } else {
    const j = nextDistinct(cut, 0, m);
    back = 0;
    const inward = j >= 0 ? dir(cut, 0, j) : null;
    d = inward && { x: -inward.x, y: -inward.y };
  }
  if (!d) return null;
  const angle = fixed ?? Math.atan2(d.y, d.x);
  const [ux, uy] = fixed === undefined ? [d.x, d.y] : [Math.cos(fixed), Math.sin(fixed)];
  return { x: cut.points[back * 2] + ux * inset, y: cut.points[back * 2 + 1] + uy * inset, angle };
}

/** Each authored interior vertex's mid site on `pl`, as {@link markerSites} places them. */
function midSites(pl: Polyline, sources: Uint32Array | null): MarkerSite[] {
  const A = pl.anchorA, B = pl.anchorB, T = pl.anchorT;
  const out: MarkerSite[] = [];
  if (!A || !B || !T) return out;
  const n = pl.points.length / 2;
  const src = (a: number) => (sources === null ? a : sources[a] ?? a);
  // The authored vertex point `i` belongs to, or -1 for a flattened sample between two: a cut corner's points
  // all belong to its vertex, the bare anchors of its cut and the samples between them alike.
  const vertexOf = (i: number) => (A[i] === B[i] ? (T[i] === 0 ? src(A[i]) : -1) : src(A[i]) === src(B[i]) ? src(A[i]) : -1);
  const isAnchor = (i: number) => A[i] === B[i] && T[i] === 0;
  const first = vertexOf(0);
  for (let i = 1; i < n; i++) {
    const v = vertexOf(i);
    if (v < 0) continue;
    let j = i;
    while (j + 1 < n && vertexOf(j + 1) === v) j++;
    const from = i;
    i = j;
    let anchored = false;
    for (let k = from; k <= j; k++) anchored ||= isAnchor(k);
    // A corner the run starts or ends inside, or one wrapping to a closed run's start, is cut by the window.
    if (!anchored || vertexOf(from - 1) === v || (!pl.closed && j === n - 1) || (pl.closed && j === n - 1 && v === first)) continue;
    out.push(midSite(pl, from, j));
  }
  return out;
}

/** The mid site of the vertex `pl` draws from point `from` to point `to`: halfway along, on the bisector of the
 *  directions entering at `from` and leaving at `to`. */
function midSite(pl: Polyline, from: number, to: number): MarkerSite {
  const n = pl.points.length / 2;
  const p = prevDistinct(pl, from);
  let q = nextDistinct(pl, to, n);
  if (q < 0 && pl.closed) q = nextDistinctFromStart(pl, to);
  // A vertex repeating its neighbor on one side points along the other, and one that
  // never leaves its point along x, as an end does.
  const inDir = (p >= 0 ? dir(pl, p, from) : null) ?? (q >= 0 ? dir(pl, to, q) : null) ?? X_AXIS;
  const outDir = (q >= 0 ? dir(pl, to, q) : null) ?? inDir;
  let bx = inDir.x + outDir.x;
  let by = inDir.y + outDir.y;
  // A 180° reversal leaves no bisector; fall back to the arriving direction.
  if (Math.hypot(bx, by) < EPS) { bx = inDir.x; by = inDir.y; }
  const { x, y } = halfway(pl, from, to);
  return { x, y, angle: Math.atan2(by, bx), role: 'mid' };
}

/** The point halfway along `pl` from point `from` to point `to`. */
function halfway(pl: Polyline, from: number, to: number): { x: number; y: number } {
  const p = pl.points;
  if (from === to) return { x: p[from * 2], y: p[from * 2 + 1] };
  let total = 0;
  for (let k = from; k < to; k++) total += Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]);
  let left = total / 2;
  for (let k = from; k < to; k++) {
    const len = Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]);
    if (left <= len && len > 0) {
      const f = left / len;
      return { x: lerp(p[k * 2], p[k * 2 + 2], f), y: lerp(p[k * 2 + 1], p[k * 2 + 3], f) };
    }
    left -= len;
  }
  return { x: p[to * 2], y: p[to * 2 + 1] };
}
