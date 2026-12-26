import {
  aabbCenter, cornerFrames, linePath, PathBuilder, rotatedRectCorners, withCorner, type Path, type PolygonPath,
  type RectPose,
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
   *  at the second box along the same axis, on the side that faces the first. An elbow keeps a pinned side, since it
   *  can go around; a straight line keeps it only where its line from that side stays out of both boxes. */
  side?: Side;
  /** How far an elbow runs out of the first box before it turns. Left out, half the gap between the two sides, or
   *  `STAND_OFF` where there is no gap, and never past half the way to where the second box first meets its path. */
  stub?: number;
  /** The most an elbow's corners are rounded by. 0 leaves them sharp; a radius longer than a leg is cut to fit it,
   *  and one whose arc would run into a box is cut until it does not. */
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
const SIDES: readonly Side[] = ['left', 'right', 'top', 'bottom'];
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

/** How far a ray from `a` along the unit `dir` runs before it enters a box as drawn: Infinity where it never does,
 *  and where `a` is inside already. */
function untilInside({ middle, u, v }: Drawn, a: Point, dir: Point): number {
  const area = cross(u, v);
  if (area === 0) return Infinity;
  const p = minus(a, middle);
  const edge = 1 - 1e-6;
  let enter = -Infinity;
  let leave = Infinity;
  for (const [at, step] of [[cross(p, v), cross(dir, v)], [cross(u, p), cross(u, dir)]]) {
    if (step === 0) {
      if (Math.abs(at / area) >= edge) return Infinity;
      continue;
    }
    const ends = [(-edge * area - at) / step, (edge * area - at) / step];
    enter = Math.max(enter, Math.min(...ends));
    leave = Math.min(leave, Math.max(...ends));
  }
  return enter < leave && enter > 0 ? enter : Infinity;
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

/** An open line through `points`, each point but the ends rounded to its own radius in `radii`. */
function cornered(points: readonly Point[], radii: readonly number[]): PolygonPath {
  const b = new PathBuilder().moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) b.lineTo(p.x, p.y);
  let path = b.build();
  for (let i = 1; i < points.length - 1; i++) {
    if (radii[i] > 0) path = withCorner(path, i, { shape: 'round', radius: radii[i] });
  }
  return path;
}

/** `points` without a point that repeats the one before it. */
function distinct(points: readonly Point[]): Point[] {
  return points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
}

/** Whether the legs from `a` to `b` and from `c` to `d` share a point. */
function meets(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = cross(minus(d, c), minus(a, c));
  const d2 = cross(minus(d, c), minus(b, c));
  const d3 = cross(minus(b, a), minus(c, a));
  const d4 = cross(minus(b, a), minus(d, a));
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  const on = (p: Point, q: Point, r: Point) => Math.min(p.x, q.x) <= r.x && r.x <= Math.max(p.x, q.x)
    && Math.min(p.y, q.y) <= r.y && r.y <= Math.max(p.y, q.y);
  return (d1 === 0 && on(c, d, a)) || (d2 === 0 && on(c, d, b)) || (d3 === 0 && on(a, b, c))
    || (d4 === 0 && on(a, b, d));
}

/** What an elbow gives up, judged on the whole line, worst first: legs that double straight back on the leg before;
 *  legs that meet or run along one they do not adjoin; a last leg that comes in other than against `normal`, the way
 *  the side it ends on faces; and legs that run through a box. A line that gives up none of them is clear. */
function faults(line: readonly Point[], boxes: readonly Drawn[], normal: Point) {
  const legs = line.slice(1).map((p, i) => minus(p, line[i]));
  const reversals = legs.filter((leg, i) => i > 0 && dot(leg, legs[i - 1]) < 0).length;
  let crossings = 0;
  for (let i = 0; i < legs.length; i++) {
    for (let j = i + 2; j < legs.length; j++) {
      if (meets(line[i], line[i + 1], line[j], line[j + 1])) crossings++;
    }
  }
  const last = legs.at(-1);
  const wrongWay = last !== undefined && !(dot(last, normal) < 0);
  const cut = legs.reduce((sum, _, i) => sum + boxes.filter((box) => cuts(box, line[i], line[i + 1])).length, 0);
  return { reversals, crossings, wrongWay, cut, clear: reversals + crossings + cut === 0 && !wrongWay };
}

const lengthOf = (line: readonly Point[]) =>
  line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - line[i].x, p.y - line[i].y), 0);

/** Whether `a` ranks before `b`, comparing in order. */
function before(a: readonly number[], b: readonly number[]): boolean {
  const i = a.findIndex((x, k) => x !== b[k]);
  return i >= 0 && a[i] < b[i];
}

// --8<-- [start:elbow]
/** The points of an elbow whose first turn is at `turn`: out, across, and in where that clears both boxes, else around
 *  them, by the gap between the boxes, past both, or round the far side of the second. Every line is judged whole,
 *  and the shortest clear one wins. Where none is clear, the route gives up, in this order, that it stays out of the
 *  boxes, that it comes in against its last side, and then that no leg meets another; it doubles back last of all.
 *  Boxes that overlap keep the three legs wherever those do not fold. */
function elbow(from: Drawn, to: Drawn, side: Side, arrive: Side, turn: Point): Point[] {
  const start = anchorOf(from, side);
  const end = anchorOf(to, arrive);
  const normal = NORMAL[arrive];
  // `m` is the axis the route leaves and arrives along, and `n` the one it crosses on.
  const [m, n] = level(side) ? (['x', 'y'] as const) : (['y', 'x'] as const);
  const at = (main: number, across: number): Point => (m === 'x' ? { x: main, y: across } : { x: across, y: main });

  const direct = distinct([start, turn, at(turn[m], end[n]), end]);
  // The last leg starts off the arrival side, or halfway to the first box where that is nearer; or, for a turned box
  // whose corner is in the way there, past both boxes. A way round the second box's far side runs `beyond` it.
  const room = Math.max(from.min[m] - to.max[m], to.min[m] - from.max[m]);
  const off = room > 0 ? Math.min(STAND_OFF, room / 2) : STAND_OFF;
  const entries = normal[m] > 0
    ? [to.max[m] + off, Math.max(from.max[m], to.max[m]) + STAND_OFF]
    : [to.min[m] - off, Math.min(from.min[m], to.min[m]) - STAND_OFF];
  const beyond = normal[m] > 0 ? to.min[m] - STAND_OFF : to.max[m] + STAND_OFF;
  const lanes = [
    Math.min(from.min[n], to.min[n]) - STAND_OFF, Math.max(from.max[n], to.max[n]) + STAND_OFF,
    to.min[n] - STAND_OFF, to.max[n] + STAND_OFF,
  ];
  const near = Math.min(from.max[n], to.max[n]);
  const far = Math.max(from.min[n], to.min[n]);
  if (far > near) lanes.unshift((near + far) / 2);
  const around = entries.flatMap((entry) => lanes.flatMap((lane) => [
    distinct([start, turn, at(turn[m], lane), at(entry, lane), at(entry, end[n]), end]),
    ...lanes.map((back) => distinct([
      start, turn, at(turn[m], lane), at(beyond, lane), at(beyond, back), at(entry, back), at(entry, end[n]), end,
    ])),
  ]));
  const overlap = room <= 0 && far <= near;
  const rank = (line: Point[]) => {
    const f = faults(line, [from, to], normal);
    return [Number(!f.clear), f.reversals, f.crossings, Number(overlap && line !== direct), Number(f.wrongWay), f.cut,
      lengthOf(line)];
  };
  let best = direct;
  let bestRank = rank(direct);
  for (const line of around) {
    const r = rank(line);
    if (before(r, bestRank)) [best, bestRank] = [line, r];
  }
  return best;
}
// --8<-- [end:elbow]

/** Whether the arc rounding turn `i` of `line`, drawn on `path`, runs into a box that neither of the turn's legs
 *  runs through. An elbow's legs meet at right angles, where a round corner is a quarter circle of its setback. */
function arcEnters(path: PolygonPath, line: readonly Point[], i: number, boxes: readonly Drawn[]): boolean {
  const t = cornerFrames(path).find((f) => f.index === i)?.trim ?? 0;
  const [a, p, b] = [line[i - 1], line[i], line[i + 1]];
  const unit = (d: Point): Point => ({ x: d.x / Math.hypot(d.x, d.y), y: d.y / Math.hypot(d.x, d.y) });
  const [din, dout] = [unit(minus(p, a)), unit(minus(b, p))];
  if (!(t > 0) || Math.abs(cross(din, dout)) < 1e-9) return false;
  const c = along(along(p, din, -t), dout, t);
  const arc = Array.from({ length: 17 }, (_, k) => {
    const turned = (k / 16) * (Math.PI / 2);
    return along(along(c, dout, -t * Math.cos(turned)), din, t * Math.sin(turned));
  });
  return boxes.some((box) => !cuts(box, a, p) && !cuts(box, p, b)
    && arc.slice(1).some((q, k) => cuts(box, arc[k], q)));
}

/** The radius each turn of `line` is rounded to: `radius`, cut where its arc would run into a box, so the line as
 *  drawn stays out of every box its construction stays out of. */
function radiiFor(line: readonly Point[], radius: number, boxes: readonly Drawn[]): number[] {
  const radii = line.map((_, i) => (i > 0 && i < line.length - 1 ? Math.max(0, radius) : 0));
  const enters = (i: number) => radii[i] > 0 && arcEnters(cornered(line, radii), line, i, boxes);
  // Cutting one corner can give its neighbor room for a longer setback, so each pass checks them all again.
  for (let pass = 0; pass <= line.length; pass++) {
    const failing = radii.map((_, i) => i).filter(enters);
    if (failing.length === 0) return radii;
    for (const i of failing) {
      let [clear, blocked] = [0, radii[i]];
      for (let k = 0; k < 12; k++) {
        radii[i] = (clear + blocked) / 2;
        if (enters(i)) blocked = radii[i];
        else clear = radii[i];
      }
      radii[i] = clear;
    }
  }
  for (let i = 0; i < radii.length; i++) if (enters(i)) radii[i] = 0;
  return radii;
}

/** The side a route leaves by: the pinned one, or the side facing the second box. An elbow keeps it, since it can go
 *  around. One segment cannot, so it keeps the side only while its line from there stays out of both boxes as drawn,
 *  and otherwise takes the first side whose line does, the facing side first; where none does, it keeps the side. */
function sideFor(from: Rect, to: Rect, first: Drawn, second: Drawn, settings: RouteSettings): Side {
  const chosen = settings.side ?? facing(from, to);
  const segment = settings.style === 'straight' || (settings.style === 'curved' && settings.tension === 0);
  if (!segment) return chosen;
  const clear = (side: Side) => {
    const a = anchorOf(first, side);
    const b = anchorOf(second, facingOn(to, from, level(side)));
    return !cuts(first, a, b) && !cuts(second, a, b);
  };
  return [chosen, facing(from, to), ...SIDES].find(clear) ?? chosen;
}

// --8<-- [start:route]
/** The route of a link from one box to another. A pure function of its arguments: the lab tunes it, and the same
 *  function can route a link in any app. */
export function route(from: Rect, to: Rect, settings: RouteSettings): Route {
  const [first, second] = [drawn(from), drawn(to)];
  const side = sideFor(from, to, first, second, settings);
  const arrive = facingOn(to, from, level(side));
  const start = anchorOf(first, side);
  const end = anchorOf(second, arrive);
  const out = NORMAL[side];
  // How far the second side lies ahead of the first, along the way the route leaves, and how far the route can run
  // that way before it meets the second box as drawn, which a turned box can put nearer than its side.
  const gap = (end.x - start.x) * out.x + (end.y - start.y) * out.y;
  const ahead = Math.min(gap > 0 ? gap : Infinity, untilInside(second, start, out));
  const stub = settings.stub ?? (gap > 0 ? ahead / 2 : Math.min(STAND_OFF, ahead / 2));
  if (settings.style === 'straight') {
    return { path: linePath(start, end), side, stub, frame: [], points: [] };
  }
  if (settings.style === 'curved') {
    const pull = settings.tension * Math.hypot(end.x - start.x, end.y - start.y);
    const c1 = along(start, out, pull);
    const c2 = along(end, NORMAL[arrive], pull);
    const path = new PathBuilder().moveTo(start.x, start.y)
      .curveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y).build();
    return { path, side, stub, frame: [[start, c1], [end, c2]], points: [c1, c2] };
  }
  const line = elbow(first, second, side, arrive, along(start, out, stub));
  const path = cornered(line, radiiFor(line, settings.radius, [first, second]));
  return { path, side, stub, frame: [line], points: line.slice(1, -1) };
}
// --8<-- [end:route]
