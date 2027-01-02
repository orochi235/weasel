/**
 * Bringing each end of an ELK route onto the port the diagram will draw it from, at the box the node will really
 * stand at once the plan is applied, so a plan's `routes` is the line its ports and waypoints draw.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import type { Bounds, Port } from '@weasel-js/diagram/layout';
import { dedupe } from './fromElk';

/** One end of a route: the box it is drawn at, a node's or a cluster's, and the ports it may take there. */
export interface RouteEnd {
  box: Bounds;
  ports: readonly Port[];
}

/** `route` with each node end ended on a port, and the port each end took. */
export interface SettledRoute {
  route: Vec2[];
  from?: string;
  to?: string;
}

/** A side of a box. */
export type Face = 'top' | 'right' | 'bottom' | 'left';
const FACES: readonly Face[] = ['top', 'right', 'bottom', 'left'];
const INWARD: Record<Face, Vec2> = { top: { x: 0, y: 1 }, right: { x: -1, y: 0 }, bottom: { x: 0, y: -1 }, left: { x: 1, y: 0 } };

/** The sides of its box a resolved port is on, read from `Port.normal`, the direction an edge leaves it along: the one
 *  its dominant axis points to, both at an exact diagonal (a corner), and none for a port with no direction. */
export function sidesOf(port: Pick<Port, 'normal'>): Face[] {
  const n = port.normal;
  if (n === null || (n.x === 0 && n.y === 0)) return [];
  const across: Face = n.x > 0 ? 'right' : 'left';
  const down: Face = n.y > 0 ? 'bottom' : 'top';
  const lean = Math.abs(n.x) - Math.abs(n.y);
  if (Math.abs(lean) <= 1e-9 * Math.hypot(n.x, n.y)) return [down, across];
  return lean > 0 ? [across] : [down];
}

/** How far a route keeps off each face of a box where it is brought onto a port or taken around the box. */
export type Room = Readonly<Record<Face, number>>;

/** `route` with each end settled onto a port, both chosen from the route as ELK laid it: an end with no
 *  {@link RouteEnd} stays where ELK put it. `room` is how far each end may keep off a face of its box,
 *  and `obstacles` the boxes of every node, which a bend slid onto a port must not run through. */
export function settledRoute(
  route: readonly Vec2[],
  from: RouteEnd | undefined,
  to: RouteEnd | undefined,
  room: Room,
  obstacles: readonly Bounds[],
): SettledRoute {
  const reversed = [...route].reverse();
  const fromPick = from !== undefined ? pickPort(route, from, room, obstacles) : undefined;
  const toPick = to !== undefined ? pickPort(reversed, to, room, obstacles) : undefined;
  let points = fromPick !== undefined ? fromPick.onto(route) : [...route];
  if (toPick !== undefined) points = toPick.onto(points.reverse()).reverse();
  return {
    route: dedupe(points),
    ...(fromPick !== undefined ? { from: fromPick.port } : {}),
    ...(toPick !== undefined ? { to: toPick.port } : {}),
  };
}

/** The port the end of `route` at its first point takes: the one met nearest where ELK met the box, a port being met
 *  when the face the route meets is among its sides, or always when it has none; or else the one the shortest way
 *  around the box. `onto` ends a route, as it stands by then, on that port. A port with no side is reached straight
 *  from ELK's next point, since no face of the box stands in the way. Off the face it meets, the end keeps that face's
 *  room, but never more than half the way to ELK's next point, so it never passes that bend and both ends of a
 *  two-point route fit. */
function pickPort(
  route: readonly Vec2[],
  end: RouteEnd,
  room: Room,
  obstacles: readonly Bounds[],
): { port: string; onto: (route: readonly Vec2[]) => Vec2[] } | undefined {
  const [at, next] = [route[0]!, route[1]!];
  const face = approachFace(end.box, at, next);
  const off = Math.min(room[face], Math.max(0, beyond(end.box, face, next)) / 2);
  const met = end.ports.filter((p) => {
    const sides = sidesOf(p);
    return sides.length === 0 || sides.includes(face);
  });
  if (met.length > 0) {
    const port = met.reduce((a, b) => (dist(b.point, at) < dist(a.point, at) ? b : a));
    const straight = sidesOf(port).length === 0;
    return { port: port.id, onto: (r) => (straight ? [port.point, ...r.slice(1)] : ontoPort(r, port.point, face, off, obstacles)) };
  }
  const clear: Room = { ...room, [face]: off };
  let best: { path: Vec2[]; length: number; port: string } | undefined;
  for (const port of end.ports) {
    for (const side of sidesOf(port)) {
      const path = around(end.box, clear, at, face, port.point, side);
      const length = pathLength(path);
      if (best === undefined || length < best.length) best = { path, length, port: port.id };
    }
  }
  if (best === undefined) return undefined;
  const path = best.path;
  return { port: best.port, onto: (r) => [...path, ...r.slice(1)] };
}

/** How far `p` lies out past `face` of `box`; negative inside it. */
function beyond(box: Bounds, face: Face, p: Vec2): number {
  if (face === 'top') return box.y - p.y;
  if (face === 'bottom') return p.y - box.y - box.height;
  if (face === 'left') return box.x - p.x;
  return p.x - box.x - box.width;
}

/** The face of `box` a route enters running from `next` to `end`: the one its last leg runs into when that leg is
 *  axis-aligned, and otherwise the face nearest where it meets the box, a corner going to the face it enters. */
function approachFace(box: Bounds, end: Vec2, next: Vec2): Face {
  const d = { x: end.x - next.x, y: end.y - next.y };
  if (d.x === 0 && d.y !== 0) return d.y > 0 ? 'top' : 'bottom';
  if (d.y === 0 && d.x !== 0) return d.x > 0 ? 'left' : 'right';
  const p = entryOnto(next, end, box) ?? end;
  const gaps = FACES.map((f) => gap(box, f, p));
  const nearest = Math.min(...gaps);
  const tied = FACES.filter((_, i) => gaps[i]! - nearest <= 1e-6);
  const inward = (f: Face) => INWARD[f].x * d.x + INWARD[f].y * d.y;
  return tied.reduce((a, b) => (inward(b) > inward(a) ? b : a));
}

/** `route`, whose first point is an end on `face`, ending at `port` on that face instead. An axis-aligned last leg
 *  stays so: it jogs `off` beside the box, onto ELK's line, which runs on unchanged past it. Its bend slides instead,
 *  saving the jog's two bends, only where that is safe: the segment after the bend is square to the leg, the moved
 *  leg still leaves the box outward, the bend does not pass the point after it, and neither the moved leg nor the
 *  segment the slide lengthens or shortens runs through any of `obstacles`. */
function ontoPort(route: readonly Vec2[], port: Vec2, face: Face, off: number, obstacles: readonly Bounds[]): Vec2[] {
  const [end, next, after] = [route[0]!, route[1]!, route[2]];
  const rest = route.slice(1);
  const vertical = same(end.x, next.x) && !same(end.y, next.y);
  if (!vertical && !(same(end.y, next.y) && !same(end.x, next.x))) return [port, ...rest];
  // `u` runs across the leg, `v` along it, and `out` is the way along it away from the box.
  const u = (p: Vec2) => (vertical ? p.x : p.y);
  const v = (p: Vec2) => (vertical ? p.y : p.x);
  const at = (across: number, along: number): Vec2 => (vertical ? { x: across, y: along } : { x: along, y: across });
  const out = face === 'bottom' || face === 'right' ? 1 : -1;
  // ELK's end and the port are summed in different orders, so a leg already square with the port can be an ulp off it.
  if (same(u(next), u(port))) return [port, at(u(port), v(next)), ...route.slice(2)];
  if (after !== undefined && same(v(after), v(next)) && !same(u(after), u(next))) {
    const slid = at(u(port), v(next));
    const outward = (v(slid) - v(port)) * out > 0;
    const passes = Math.sign(u(after) - u(next)) === Math.sign(u(port) - u(next)) && Math.abs(u(port) - u(next)) > Math.abs(u(after) - u(next));
    const clear = !obstacles.some((box) => throughBox(port, slid, box) || throughBox(slid, after, box));
    if (outward && !passes && clear) return [port, slid, ...route.slice(2)];
  }
  const jog = v(port) + out * off;
  return [port, at(u(port), jog), at(u(next), jog), ...rest];
}

/** Whether the segment `a`–`b` runs through the inside of `box`, not just along or up to its edge. */
function throughBox(a: Vec2, b: Vec2, box: Bounds): boolean {
  const e = 1e-6;
  const d = { x: b.x - a.x, y: b.y - a.y };
  let enter = 0;
  let leave = 1;
  for (const [p, dp, lo, hi] of [
    [a.x, d.x, box.x + e, box.x + box.width - e],
    [a.y, d.y, box.y + e, box.y + box.height - e],
  ] as const) {
    if (hi <= lo) return false;
    if (dp === 0) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    const [s, t] = [(lo - p) / dp, (hi - p) / dp];
    enter = Math.max(enter, Math.min(s, t));
    leave = Math.min(leave, Math.max(s, t));
  }
  return enter < leave;
}

/** Whether two coordinates are one, allowing for the rounding of summing them in another order. */
function same(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** The path from `port`, on `box`'s `portFace`, out past `box` by each face's `room`, around its corners the shorter
 *  way, to the face `end` met, ending level with `end` there. */
function around(box: Bounds, room: Room, end: Vec2, face: Face, port: Vec2, portFace: Face): Vec2[] {
  const o = { l: box.x - room.left, t: box.y - room.top, r: box.x + box.width + room.right, b: box.y + box.height + room.bottom };
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  const out = (f: Face, p: Vec2): Vec2 =>
    f === 'top' ? { x: clamp(p.x, o.l, o.r), y: o.t }
      : f === 'bottom' ? { x: clamp(p.x, o.l, o.r), y: o.b }
        : f === 'left' ? { x: o.l, y: clamp(p.y, o.t, o.b) }
          : { x: o.r, y: clamp(p.y, o.t, o.b) };
  // Each face's corners in clockwise order.
  const corners: Record<Face, [Vec2, Vec2]> = {
    top: [{ x: o.l, y: o.t }, { x: o.r, y: o.t }],
    right: [{ x: o.r, y: o.t }, { x: o.r, y: o.b }],
    bottom: [{ x: o.r, y: o.b }, { x: o.l, y: o.b }],
    left: [{ x: o.l, y: o.b }, { x: o.l, y: o.t }],
  };
  const walk = (step: 1 | 3): Vec2[] => {
    const path = [port, out(portFace, port)];
    for (let f = portFace; f !== face; f = FACES[(FACES.indexOf(f) + step) % 4]!) path.push(corners[f][step === 1 ? 1 : 0]);
    // Level with `end` itself, however far beside the box ELK left it, so the leg to ELK's next point stays square.
    const level = face === 'top' || face === 'bottom' ? { x: end.x, y: out(face, end).y } : { x: out(face, end).x, y: end.y };
    return [...path, level];
  };
  const [cw, ccw] = [walk(1), walk(3)];
  return pathLength(cw) <= pathLength(ccw) ? cw : ccw;
}

/** Where the line from `from` through `to`, carried on past `to`, first meets `box`, if it does. */
function entryOnto(from: Vec2, to: Vec2, box: Bounds): Vec2 | undefined {
  const d = { x: to.x - from.x, y: to.y - from.y };
  let enter = 0;
  let leave = Infinity;
  for (const [p, dp, lo, hi] of [
    [to.x, d.x, box.x, box.x + box.width],
    [to.y, d.y, box.y, box.y + box.height],
  ] as const) {
    if (dp === 0) {
      if (p < lo || p > hi) return undefined;
      continue;
    }
    const [a, b] = [(lo - p) / dp, (hi - p) / dp];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter <= leave ? { x: to.x + d.x * enter, y: to.y + d.y * enter } : undefined;
}

function gap(box: Bounds, face: Face, p: Vec2): number {
  if (face === 'top') return Math.abs(p.y - box.y);
  if (face === 'right') return Math.abs(p.x - box.x - box.width);
  if (face === 'bottom') return Math.abs(p.y - box.y - box.height);
  return Math.abs(p.x - box.x);
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const pathLength = (path: readonly Vec2[]) => path.slice(1).reduce((sum, p, i) => sum + dist(p, path[i]!), 0);
