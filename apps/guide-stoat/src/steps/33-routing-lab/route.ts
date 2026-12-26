import {
  aabbCenter, linePath, PathBuilder, rotatedRectCorners, withCorner, type Path, type PolygonPath, type RectPose,
} from '@weasel-js/core';

export type Point = { x: number; y: number };
/** A box as the route reads it: where it is, how big, and how it is turned. */
export type Rect = RectPose;
/** A side of a box by the way it faces on the page, whichever way the box is turned. */
export type Side = 'left' | 'right' | 'top' | 'bottom';
export type RouteStyle = 'straight' | 'elbow' | 'curved';

// --8<-- [start:route-settings]
/** The levers a route is tuned by. */
export interface RouteSettings {
  /** The line's shape: straight from side to side, an elbow of level and upright legs, or a curve. */
  style: RouteStyle;
  /** The side of the first box the route leaves by. Left out, the side facing the second box. The route arrives
   *  at the second box along the same axis, on the side that faces the first. */
  side?: Side;
  /** How far an elbow runs out of the first box before it turns. Left out, half the gap between the two sides, or
   *  `STAND_OFF` where there is no gap. */
  stub?: number;
  /** The radius of an elbow's corners. 0 leaves them sharp; a radius longer than a leg is cut to fit it. */
  radius: number;
  /** How far a curve's control points reach out of each side, as a share of the distance between the ends. */
  tension: number;
}
// --8<-- [end:route-settings]

/** A route, and how it was built. */
export interface Route {
  /** The line between the boxes, in the boxes' own coordinates. */
  path: Path;
  /** The side it left by, and how long its stub came to: the pinned levers, or what the route chose. */
  side: Side;
  stub: number;
  /** The construction: the lines the path was built on, and the points it turns at or pulls toward. */
  frame: Point[][];
  points: Point[];
}

/** The settings a route starts from: an elbow with a small radius, its side and stub chosen for it. */
export const DEFAULTS: RouteSettings = { style: 'elbow', radius: 12, tension: 0.5 };

/** How far an elbow keeps from the boxes where it has to go around them. */
const STAND_OFF = 24;

const NORMAL: Record<Side, Point> = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 },
};
const level = (side: Side) => side === 'left' || side === 'right';
const along = (p: Point, n: Point, d: number): Point => ({ x: p.x + n.x * d, y: p.y + n.y * d });

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

/** A box as it is drawn: its middle, how far `u` and `v` reach from there to two adjoining sides, and its extents. */
function drawn(box: Rect) {
  const corners = rotatedRectCorners({ ...box, rotation: box.rotation ?? 0 });
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const half = (p: Point): Point => ({ x: p.x / 2, y: p.y / 2 });
  return {
    middle: aabbCenter(box),
    u: half(minus(corners[1], corners[0])),
    v: half(minus(corners[3], corners[0])),
    min: { x: Math.min(...xs), y: Math.min(...ys) },
    max: { x: Math.max(...xs), y: Math.max(...ys) },
  };
}
type Drawn = ReturnType<typeof drawn>;

/** Where the line from a box's middle out of one side leaves the box as drawn: that side's middle, unless turned. */
function anchorOf({ middle, u, v }: Drawn, side: Side): Point {
  const n = NORMAL[side];
  const reach = Math.abs(cross(u, v)) / Math.max(Math.abs(cross(n, v)), Math.abs(cross(u, n)));
  return along(middle, n, reach || 0);
}

/** Whether the leg from `a` to `b` runs through the inside of a box. Touching its edge does not count. */
function cuts({ middle, u, v }: Drawn, a: Point, b: Point): boolean {
  const area = cross(u, v);
  if (area === 0) return false;
  const p = minus(a, middle);
  const d = minus(b, a);
  const edge = 1 - 1e-6;
  let enter = 0;
  let leave = 1;
  // Along `u`, then along `v`, the inside lies between -1 and 1: the part of the leg between them on both is inside.
  for (const [at, step] of [[cross(p, v), cross(d, v)], [cross(u, p), cross(u, d)]]) {
    if (step === 0) {
      if (Math.abs(at / area) >= edge) return false;
      continue;
    }
    const ends = [(-edge * area - at) / step, (edge * area - at) / step];
    enter = Math.max(enter, Math.min(...ends));
    leave = Math.min(leave, Math.max(...ends));
  }
  return enter < leave;
}

/** The side of `box` that faces `other`: left or right where the two are further apart across than down. */
function facing(box: Rect, other: Rect): Side {
  const a = aabbCenter(box);
  const b = aabbCenter(other);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'bottom' : 'top';
}

/** The side of `box` facing `other` along one axis. */
function facingOn(box: Rect, other: Rect, levelAxis: boolean): Side {
  const a = aabbCenter(box);
  const b = aabbCenter(other);
  if (levelAxis) return b.x >= a.x ? 'right' : 'left';
  return b.y >= a.y ? 'bottom' : 'top';
}

/** An open line through `points`, every point but the ends rounded to `radius`. */
function cornered(points: readonly Point[], radius: number): PolygonPath {
  const b = new PathBuilder().moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) b.lineTo(p.x, p.y);
  let path = b.build();
  if (radius <= 0) return path;
  for (let i = 1; i < points.length - 1; i++) path = withCorner(path, i, { shape: 'round', radius });
  return path;
}

/** `points` without a point that repeats the one before it. */
function distinct(points: readonly Point[]): Point[] {
  return points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
}

/** Whether two legs that do not follow one another meet anywhere, so the line runs into itself. Every leg is level or
 *  upright, so two meet where their extents overlap on both axes. */
function crossesItself(line: readonly Point[]): boolean {
  const overlap = (a: number, b: number, c: number, d: number) =>
    Math.max(Math.min(a, b), Math.min(c, d)) <= Math.min(Math.max(a, b), Math.max(c, d));
  for (let i = 0; i + 1 < line.length; i++) {
    for (let j = i + 2; j + 1 < line.length; j++) {
      const [a, b, c, d] = [line[i], line[i + 1], line[j], line[j + 1]];
      if (overlap(a.x, b.x, c.x, d.x) && overlap(a.y, b.y, c.y, d.y)) return true;
    }
  }
  return false;
}

/** Whether a line never doubles back on itself, and comes in against `normal`, the way the side it ends on faces. */
function comesIn(line: readonly Point[], normal: Point): boolean {
  const legs = line.slice(1).map((p, i) => minus(p, line[i]));
  return legs.every((leg, i) => (i === 0 || dot(leg, legs[i - 1]) >= 0) && (i < legs.length - 1 || dot(leg, normal) < 0));
}

// --8<-- [start:elbow]
/** The points of an elbow whose first turn is at `turn`: out, across, and in where that clears both boxes, else around
 *  them, by the gap between the boxes or past both, by a way that never runs into itself where there is one. */
function elbow(from: Drawn, to: Drawn, side: Side, arrive: Side, turn: Point): Point[] {
  const start = anchorOf(from, side);
  const end = anchorOf(to, arrive);
  const normal = NORMAL[arrive];
  const clear = (line: Point[]) => line.slice(1).every((p, i) => !cuts(from, line[i], p) && !cuts(to, line[i], p));
  // `m` is the axis the route leaves and arrives along, and `n` the one it crosses on.
  const [m, n] = level(side) ? (['x', 'y'] as const) : (['y', 'x'] as const);
  const at = (main: number, across: number): Point => (m === 'x' ? { x: main, y: across } : { x: across, y: main });

  const direct = distinct([start, turn, at(turn[m], end[n]), end]);

  // The last leg starts off the arrival side, or halfway to the first box where that is nearer; or, for a turned box
  // whose corner is in the way there, past both boxes.
  const room = Math.max(from.min[m] - to.max[m], to.min[m] - from.max[m]);
  const off = room > 0 ? Math.min(STAND_OFF, room / 2) : STAND_OFF;
  const entries = normal[m] > 0
    ? [to.max[m] + off, Math.max(from.max[m], to.max[m]) + STAND_OFF]
    : [to.min[m] - off, Math.min(from.min[m], to.min[m]) - STAND_OFF];
  const detour = (lane: number) => Math.abs(lane - start[n]) + Math.abs(lane - end[n]);
  const lanes = [Math.min(from.min[n], to.min[n]) - STAND_OFF, Math.max(from.max[n], to.max[n]) + STAND_OFF]
    .sort((a, b) => detour(a) - detour(b));
  const near = Math.min(from.max[n], to.max[n]);
  const far = Math.max(from.min[n], to.min[n]);
  if (far > near) lanes.unshift((near + far) / 2);
  const around = entries
    .flatMap((entry) => lanes.map((lane) => (
      distinct([start, turn, at(turn[m], lane), at(entry, lane), at(entry, end[n]), end]))))
    .filter((line) => comesIn(line, normal));
  // The first clear line that never runs into itself. One that does is taken only where every clear line does, since
  // a pinned side and stub are kept whatever they cost.
  const clearLines = [...(comesIn(direct, normal) ? [direct] : []), ...around].filter(clear);
  const found = clearLines.find((line) => !crossesItself(line)) ?? clearLines[0];
  if (found) return found;
  // A pinned stub may end inside the second box, where no lane is clear. Overlapping boxes have no way around at all.
  return (room > 0 || far > near ? around[0] : undefined) ?? direct;
}
// --8<-- [end:elbow]

// --8<-- [start:route]
/** The route of a link from one box to another. A pure function of its arguments: the lab tunes it, and the same
 *  function can route a link in any app. */
export function route(from: Rect, to: Rect, settings: RouteSettings): Route {
  const side = settings.side ?? facing(from, to);
  const arrive = facingOn(to, from, level(side));
  const [first, second] = [drawn(from), drawn(to)];
  const start = anchorOf(first, side);
  const end = anchorOf(second, arrive);
  const out = NORMAL[side];
  // How far the second side lies ahead of the first, along the way the route leaves.
  const gap = (end.x - start.x) * out.x + (end.y - start.y) * out.y;
  const stub = settings.stub ?? (gap > 0 ? Math.floor(gap / 2) : STAND_OFF);
  if (settings.style === 'straight') {
    return { path: linePath(start, end), side, stub, frame: [], points: [] };
  }
  if (settings.style === 'curved') {
    const reach = settings.tension * Math.hypot(end.x - start.x, end.y - start.y);
    const c1 = along(start, out, reach);
    const c2 = along(end, NORMAL[arrive], reach);
    const path = new PathBuilder().moveTo(start.x, start.y)
      .curveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y).build();
    return { path, side, stub, frame: [[start, c1], [end, c2]], points: [c1, c2] };
  }
  const line = elbow(first, second, side, arrive, along(start, out, stub));
  return { path: cornered(line, settings.radius), side, stub, frame: [line], points: line.slice(1, -1) };
}
// --8<-- [end:route]
