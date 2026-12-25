/**
 * Where a stroke's markers sit and which way they point.
 *
 * Computed from the polyline before any head's inset is cut from it. A head
 * with no inset sits on the line's end; one the line stops short of sits on
 * the cut, pointing along the line there.
 */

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
 * Mid sites fall only on authored vertices, never on flattened curve samples,
 * and need the polyline to carry anchor data; without it no mid sites are returned.
 * `pl`'s first point is never a mid site, nor an open `pl`'s last, so a trimmed run's ends are ends.
 * `fromClosed` marks an open run cut from a closed subpath, which takes no start or end site.
 * A head the line stops `insets` short of is seated on the shortened line: its back on the
 * line's cut end and its axis along the line there, so a curving shaft enters the back of the
 * head square. Its tip then sits `inset` past the cut, along that axis. Both ends are cut
 * together, as the ribbon cuts them, so where the insets eat the whole run both heads sit on
 * the line's own ends.
 */
export function markerSites(
  pl: Polyline,
  want: MarkerSiteRequest,
  fromClosed = pl.closed,
  insets: MarkerSiteInsets = {},
): MarkerSite[] {
  const start = insets.start ?? 0, end = insets.end ?? 0;
  const cut = start > 0 || end > 0 ? trimPolyline(pl, Math.max(start, 0), Math.max(end, 0)) : pl;
  return markerSitesOnCut(pl, want, fromClosed, insets, cut);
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
): MarkerSite[] {
  const out: MarkerSite[] = [];
  const n = pl.points.length / 2;
  if (n < 2) return out;

  // A line the trim left whole, a closed one, gives no cut end to seat on.
  const seatOn = cut === pl ? null : cut;
  if (want.start && !fromClosed) {
    const seat = seated(seatOn, insets.start ?? 0, 'start');
    if (seat) {
      // Reversed, so a start head points away from the line body the way an
      // end head does. SVG spells this `auto-start-reverse`; here it is the
      // only behavior.
      out.push({ x: seat.x, y: seat.y, angle: Math.atan2(seat.dy, seat.dx), role: 'start' });
    } else {
      const j = nextDistinct(pl, 0, n);
      const d = j >= 0 ? dir(pl, 0, j)! : X_AXIS;
      out.push({ x: pl.points[0], y: pl.points[1], angle: Math.atan2(-d.y, -d.x), role: 'start' });
    }
  }

  if (want.mid) {
    const A = pl.anchorA, B = pl.anchorB, T = pl.anchorT;
    if (A && B && T) {
      // A closed polyline's last point turns back to its first, so it is a mid site too.
      const lastMid = pl.closed ? n - 1 : n - 2;
      for (let i = 1; i <= lastMid; i++) {
        // An authored anchor, not a flattened curve sample.
        if (A[i] !== B[i] || T[i] !== 0) continue;
        const p = prevDistinct(pl, i);
        let q = nextDistinct(pl, i, n);
        if (q < 0 && pl.closed) q = nextDistinctFromStart(pl, i);
        // A vertex repeating its neighbor on one side points along the other, and one that
        // never leaves its point along x, as an end does.
        const inDir = (p >= 0 ? dir(pl, p, i) : null) ?? (q >= 0 ? dir(pl, i, q) : null) ?? X_AXIS;
        const outDir = (q >= 0 ? dir(pl, i, q) : null) ?? inDir;
        let bx = inDir.x + outDir.x;
        let by = inDir.y + outDir.y;
        // A 180° reversal leaves no bisector; fall back to the arriving direction.
        if (Math.hypot(bx, by) < EPS) { bx = inDir.x; by = inDir.y; }
        out.push({ x: pl.points[i * 2], y: pl.points[i * 2 + 1], angle: Math.atan2(by, bx), role: 'mid' });
      }
    }
  }

  if (want.end && !fromClosed) {
    const seat = seated(seatOn, insets.end ?? 0, 'end');
    if (seat) {
      out.push({ x: seat.x, y: seat.y, angle: Math.atan2(seat.dy, seat.dx), role: 'end' });
    } else {
      const last = n - 1;
      const p = prevDistinct(pl, last);
      const d = p >= 0 ? dir(pl, p, last)! : X_AXIS;
      out.push({ x: pl.points[last * 2], y: pl.points[last * 2 + 1], angle: Math.atan2(d.y, d.x), role: 'end' });
    }
  }

  return out;
}

/** Where a head the line stops `inset` short of at `end` goes, and the outward
 *  direction it points: `inset` on from `cut`'s end, the line with both ends
 *  stopped short, along its last direction there. `null` with no inset, or when
 *  the insets eat the whole line. */
function seated(cut: Polyline | null, inset: number, end: 'start' | 'end'): { x: number; y: number; dx: number; dy: number } | null {
  if (!(inset > 0) || cut === null) return null;
  const m = cut.points.length / 2;
  if (end === 'end') {
    const p = prevDistinct(cut, m - 1);
    const d = p >= 0 ? dir(cut, p, m - 1) : null;
    if (!d) return null;
    return { x: cut.points[(m - 1) * 2] + d.x * inset, y: cut.points[(m - 1) * 2 + 1] + d.y * inset, dx: d.x, dy: d.y };
  }
  const j = nextDistinct(cut, 0, m);
  const d = j >= 0 ? dir(cut, 0, j) : null;
  if (!d) return null;
  return { x: cut.points[0] - d.x * inset, y: cut.points[1] - d.y * inset, dx: -d.x, dy: -d.y };
}
