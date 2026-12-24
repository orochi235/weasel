/**
 * Connectors' routes as axis-aligned segments in a spatial hash: what the
 * search counts crossings against, and what finds the routes a moved obstacle
 * meets.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { simplifyStops } from '../polyline';
import { SpatialHash } from './hash';
import type { Box } from './types';
import { rectsIntersect } from '@weasel-js/geom';

/** One segment of one connector's route. */
export interface RouteSegment {
  edge: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const EPS = 1e-7;

const boxOf = (s: RouteSegment): Box => ({
  x: Math.min(s.x0, s.x1), y: Math.min(s.y0, s.y1), width: Math.abs(s.x1 - s.x0), height: Math.abs(s.y1 - s.y0),
});

/** Whether segment `s` shares a point with the inside or edge of `box`. */
function touches(s: RouteSegment, box: Box): boolean {
  const b = boxOf(s);
  return rectsIntersect(b, box);
}

export class SegmentIndex {
  private readonly hash = new SpatialHash<RouteSegment>();
  private readonly scratch: RouteSegment[] = [];

  private readonly replaceable: Map<string, RouteSegment[]> | undefined;

  constructor(trackRoutes = false) {
    if (trackRoutes) this.replaceable = new Map();
  }

  replace(edge: string, points: readonly Vec2[]): void {
    for (const segment of this.replaceable?.get(edge) ?? []) this.hash.remove(segment, boxOf(segment));
    this.replaceable?.delete(edge);
    this.add(edge, points);
  }

  /** File every segment of `points`, connector `edge`'s polyline. */
  add(edge: string, points: readonly Vec2[]): void {
    const runEnds = simplifyStops(points);
    const tracked = this.replaceable === undefined ? undefined : this.replaceable.get(edge) ?? [];
    if (tracked !== undefined) this.replaceable!.set(edge, tracked);
    for (let i = 0; i + 1 < runEnds.length; i++) {
      const a = runEnds[i]!;
      const b = runEnds[i + 1]!;
      const s = { edge, x0: a.x, y0: a.y, x1: b.x, y1: b.y };
      this.hash.insert(s, boxOf(s));
      tracked?.push(s);
    }
  }

  /** The connectors with a segment touching `box`. */
  edgesMeeting(box: Box, into: Set<string>): void {
    for (const s of this.hash.query(box)) if (touches(s, box)) into.add(s.edge);
  }

  /** The connectors with a segment on the line through the axis-aligned
   *  segment `a`–`b` that overlaps it over some length. */
  edgesAlong(a: Vec2, b: Vec2, into: Set<string>): void {
    const horizontal = Math.abs(a.y - b.y) <= EPS;
    const [c, lo, hi] = horizontal ? [a.y, Math.min(a.x, b.x), Math.max(a.x, b.x)] : [a.x, Math.min(a.y, b.y), Math.max(a.y, b.y)];
    for (const s of this.hash.query({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) })) {
      const [s0, s1, t0, t1] = horizontal ? [s.y0, s.y1, s.x0, s.x1] : [s.x0, s.x1, s.y0, s.y1];
      if (Math.abs(s0 - c) > EPS || Math.abs(s1 - c) > EPS) continue;
      if (Math.min(hi, Math.max(t0, t1)) - Math.max(lo, Math.min(t0, t1)) > EPS) into.add(s.edge);
    }
  }

  /** How many segments of connectors other than `self` the axis-aligned step
   *  from `(x0, y0)` to `(x1, y1)` crosses at right angles. A run the step
   *  meets at its lower end counts and one at its upper end does not, so two
   *  steps meeting on a crossed run count it once between them. */
  crossings(self: string, x0: number, y0: number, x1: number, y1: number): number {
    const lx = Math.min(x0, x1);
    const hx = Math.max(x0, x1);
    const ly = Math.min(y0, y1);
    const hy = Math.max(y0, y1);
    const horizontal = ly === hy;
    this.scratch.length = 0;
    let n = 0;
    for (const s of this.hash.query({ x: lx, y: ly, width: hx - lx, height: hy - ly }, this.scratch)) {
      if (s.edge === self) continue;
      if (horizontal) {
        if (Math.abs(s.x0 - s.x1) > EPS) continue;
        const sl = Math.min(s.y0, s.y1);
        const sh = Math.max(s.y0, s.y1);
        if (s.x0 > lx - EPS && s.x0 < hx - EPS && ly > sl + EPS && ly < sh - EPS) n++;
      } else {
        if (Math.abs(s.y0 - s.y1) > EPS) continue;
        const sl = Math.min(s.x0, s.x1);
        const sh = Math.max(s.x0, s.x1);
        if (s.y0 > ly - EPS && s.y0 < hy - EPS && lx > sl + EPS && lx < sh - EPS) n++;
      }
    }
    return n;
  }
}
