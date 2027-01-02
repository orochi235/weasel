/**
 * Waypoint editing as pure math on an edge's route.
 *
 * The **stops** are the points a route must pass through: its `from` end, the
 * author's waypoints, and its `to` end. The **drawn** route is what the router
 * made of them. Every shipped router passes through each stop exactly, so the
 * drawn polyline splits at the stops and a leg's middle is found on it.
 *
 * Each edit answers the edge's new waypoints, never the whole route.
 */
import { JOG } from './routeJog';
import type { Vec2 } from '@weasel-js/core/math';
import { lerp } from '@weasel-js/geom';
import { avoid, orthogonal, type Router } from './edge';
import { simplifyStops } from './polyline';

export { simplifyStops };

/** A handle a selected edge shows along its route. `at` is where it sits, in world units. */
export type RouteHandle =
  /** Waypoint `index`: dragging moves it. */
  | { kind: 'vertex'; index: number; at: Vec2 }
  /** The middle of leg `leg`, between stops `leg` and `leg + 1`: dragging inserts a waypoint there. */
  | { kind: 'insert'; leg: number; at: Vec2 }
  /** Segment `index` of an orthogonal route, which runs along `axis`: dragging slides it across. */
  | { kind: 'segment'; index: number; axis: 'x' | 'y'; at: Vec2 };

const EPS = 1e-6;

const same = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) <= EPS && Math.abs(a.y - b.y) <= EPS;

/** The axis a segment runs along, or null when it is a point or slanted. */
export function segmentAxis(a: Vec2, b: Vec2): 'x' | 'y' | null {
  if (same(a, b)) return null;
  if (Math.abs(a.y - b.y) <= EPS) return 'x';
  if (Math.abs(a.x - b.x) <= EPS) return 'y';
  return null;
}

/** How far along segment `a`–`b` the point `p` lies, strictly inside it; null when it is off it or at an end. */
function insideSegment(p: Vec2, a: Vec2, b: Vec2): number | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return null;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  if (t <= 0 || t >= 1) return null;
  return same(p, { x: a.x + dx * t, y: a.y + dy * t }) ? t : null;
}

/** The first place on `drawn` after `after` where `p` lies: vertex `i` is place `i`, a point `t` of the way along
 *  segment `i` is `i + t`. Null when `p` is nowhere after it. */
function placeAfter(drawn: readonly Vec2[], p: Vec2, after: number): number | null {
  for (let i = Math.max(0, Math.floor(after)); i < drawn.length; i++) {
    if (i > after && same(drawn[i]!, p)) return i;
    if (i + 1 === drawn.length) break;
    const t = insideSegment(p, drawn[i]!, drawn[i + 1]!);
    if (t !== null && i + t > after) return i + t;
  }
  return null;
}

/**
 * The place on `drawn` of each stop, in route order: a bend's index, or a
 * fraction past one for a stop inside a segment (see {@link placeAfter}).
 * Each stop is found after the one before, so a route that comes back to a
 * stop places a later visit later; a stop coincident with the one before it
 * and drawn as one point shares its place. Null when one is not on `drawn`.
 */
export function stopPlaces(drawn: readonly Vec2[], stops: readonly Vec2[]): number[] | null {
  const out: number[] = [];
  let prev = -1;
  for (const [k, stop] of stops.entries()) {
    let at = placeAfter(drawn, stop, prev);
    if (at === null && k > 0 && same(stop, stops[k - 1]!)) at = prev;
    if (at === null) return null;
    out.push(at);
    prev = at;
  }
  return out;
}

/** The point at place `at` on `drawn`. */
function pointAt(drawn: readonly Vec2[], at: number): Vec2 {
  const i = Math.floor(at);
  const t = at - i;
  if (t === 0 || i + 1 >= drawn.length) return drawn[Math.min(i, drawn.length - 1)]!;
  const [p, q] = [drawn[i]!, drawn[i + 1]!];
  return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) };
}

/** The point halfway along `drawn` between places `a` and `b`, by length. */
function middleOf(drawn: readonly Vec2[], a: number, b: number): Vec2 {
  const run = [pointAt(drawn, a)];
  for (let i = Math.floor(a) + 1; i < b; i++) run.push(drawn[i]!);
  run.push(pointAt(drawn, b));
  let total = 0;
  for (let i = 0; i + 1 < run.length; i++) total += Math.hypot(run[i + 1]!.x - run[i]!.x, run[i + 1]!.y - run[i]!.y);
  let left = total / 2;
  for (let i = 0; i + 1 < run.length; i++) {
    const p = run[i]!;
    const q = run[i + 1]!;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (len >= left && len > 0) return { x: p.x + ((q.x - p.x) * left) / len, y: p.y + ((q.y - p.y) * left) / len };
    left -= len;
  }
  return run[0]!;
}

/** The handles an edge shows: a bar per segment under `orthogonal` and
 *  `avoid`, else a dot per waypoint and a hollow dot per leg, but none on a
 *  leg of no length, which has nowhere to insert into. */
export function routeHandles(drawn: readonly Vec2[], stops: readonly Vec2[], router: Router): RouteHandle[] {
  if (router === orthogonal || router === avoid) {
    const out: RouteHandle[] = [];
    for (let i = 0; i + 1 < drawn.length; i++) {
      const a = drawn[i]!;
      const b = drawn[i + 1]!;
      const axis = segmentAxis(a, b);
      if (axis !== null) out.push({ kind: 'segment', index: i, axis, at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } });
    }
    return out;
  }
  const out: RouteHandle[] = [];
  for (let k = 1; k + 1 < stops.length; k++) out.push({ kind: 'vertex', index: k - 1, at: stops[k]! });
  const at = stopPlaces(drawn, stops);
  for (let leg = 0; leg + 1 < stops.length; leg++) {
    const a = stops[leg]!;
    const b = stops[leg + 1]!;
    if (same(a, b)) continue;
    out.push({
      kind: 'insert', leg,
      at: at === null ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : middleOf(drawn, at[leg]!, at[leg + 1]!),
    });
  }
  return out;
}

const interior = (stops: readonly Vec2[]): Vec2[] => stops.slice(1, -1).map((p) => ({ x: p.x, y: p.y }));

/** The waypoints with waypoint `index` moved to `to`. */
export function dragVertex(stops: readonly Vec2[], index: number, to: Vec2): Vec2[] {
  const out = interior(stops);
  out[index] = { x: to.x, y: to.y };
  return out;
}

/** The waypoints with one at `at` inserted on leg `leg`: it becomes waypoint `leg`. */
export function insertWaypoint(stops: readonly Vec2[], leg: number, at: Vec2): Vec2[] {
  const out = interior(stops);
  out.splice(leg, 0, { x: at.x, y: at.y });
  return out;
}

/** The waypoints without waypoint `index`. */
export function removeWaypoint(stops: readonly Vec2[], index: number): Vec2[] {
  const out = interior(stops);
  out.splice(index, 1);
  return out;
}

const shifted = (p: Vec2, axis: 'x' | 'y', offset: number): Vec2 =>
  axis === 'x' ? { x: p.x, y: p.y + offset } : { x: p.x + offset, y: p.y };

/** The point `distance` from `a` toward `b`. */
function toward(a: Vec2, b: Vec2, distance: number): Vec2 {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return len === 0 ? a : { x: a.x + ((b.x - a.x) * distance) / len, y: a.y + ((b.y - a.y) * distance) / len };
}

/** Where segment `a`–`b`'s run starts and ends once each end meeting a port keeps a stub there: `JOG` long, or half
 *  the segment where that is shorter. With a port at both ends each stub takes at most a third, so a run is left
 *  between them. */
function stubTips(a: Vec2, b: Vec2, startPort: boolean, endPort: boolean): { start: Vec2; end: Vec2 } {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const jog = Math.min(JOG, length / (startPort && endPort ? 3 : 2));
  return { start: startPort ? toward(a, b, jog) : a, end: endPort ? toward(b, a, jog) : b };
}

/**
 * The waypoints of `drawn`, an orthogonal route, with segment `index` slid
 * `offset` across its axis: every interior bend of the new route, since the
 * orthogonal router recomputes elbows between stops. A segment touching a
 * port keeps a short stub there and jogs over, so the port end stays square.
 */
export function dragSegment(drawn: readonly Vec2[], index: number, offset: number): Vec2[] {
  const a = drawn[index]!;
  const b = drawn[index + 1]!;
  const axis = segmentAxis(a, b);
  if (axis === null) return interior(drawn);
  const [startPort, endPort] = [index === 0, index === drawn.length - 2];
  const { start, end } = stubTips(a, b, startPort, endPort);
  const route = [
    ...drawn.slice(0, index),
    ...(startPort ? [a, start] : []),
    shifted(start, axis, offset),
    shifted(end, axis, offset),
    ...(endPort ? [end, b] : []),
    ...drawn.slice(index + 2),
  ];
  return interior(simplifyStops(route));
}

/**
 * The waypoints of an `avoid` route with segment `index` of `drawn` slid
 * `offset` across its axis and pinned there: its two ends join the author's
 * waypoints, in route order, and the router keeps the rest. A waypoint on the
 * segment, at one of its ends or along it, moves with it, and a segment
 * meeting a port jogs off it so the port end stays square. Waypoints are
 * told apart by where the route passes them, so a route that comes back to a
 * waypoint keeps its other visit where it is. Where they cannot be placed on
 * `drawn`, they stay as they are.
 */
export function pinSegment(drawn: readonly Vec2[], stops: readonly Vec2[], index: number, offset: number): Vec2[] {
  const a = drawn[index]!;
  const b = drawn[index + 1]!;
  const axis = segmentAxis(a, b);
  const waypoints = interior(stops);
  if (axis === null) return waypoints;
  const places = stopPlaces(drawn, stops);
  if (places === null) return waypoints;
  const { start, end } = stubTips(a, b, index === 0, index === drawn.length - 2);
  const at = places.slice(1, -1);
  const before = waypoints.filter((_, k) => at[k]! < index);
  const after = waypoints.filter((_, k) => at[k]! > index + 1);
  return [...before, shifted(start, axis, offset), shifted(end, axis, offset), ...after];
}

/** The waypoints of an `avoid` route without those at either end of segment
 *  `index`, which hands the segment back to the router; null when neither end
 *  is one. A waypoint is told apart by where the route passes it, so another
 *  visit to the same point stays. */
export function unpinSegment(drawn: readonly Vec2[], stops: readonly Vec2[], index: number): Vec2[] | null {
  const waypoints = interior(stops);
  const places = stopPlaces(drawn, stops);
  if (places === null) return null;
  const at = places.slice(1, -1);
  const kept = waypoints.filter((_, k) => at[k] !== index && at[k] !== index + 1);
  return kept.length === waypoints.length ? null : kept;
}

/**
 * The waypoints with segment `index` straightened away: its neighbors run in
 * parallel, across it, and the one touching no port slides onto the other's
 * line. Null where there is no jog to straighten: the first or last segment,
 * a neighbor running along it rather than across, or both neighbors touching
 * a port.
 */
export function removeSegment(drawn: readonly Vec2[], index: number): Vec2[] | null {
  const last = drawn.length - 2;
  if (index <= 0 || index >= last) return null;
  const axis = segmentAxis(drawn[index]!, drawn[index + 1]!);
  if (axis === null) return null;
  const crossing = axis === 'x' ? 'y' : 'x';
  if (segmentAxis(drawn[index - 1]!, drawn[index]!) !== crossing || segmentAxis(drawn[index + 1]!, drawn[index + 2]!) !== crossing) return null;
  const across = (p: Vec2) => (axis === 'x' ? p.x : p.y);
  const prev = index - 1;
  const next = index + 1;
  if (next < last) return dragSegment(drawn, next, across(drawn[index]!) - across(drawn[index + 1]!));
  if (prev > 0) return dragSegment(drawn, prev, across(drawn[index + 1]!) - across(drawn[index]!));
  return null;
}
