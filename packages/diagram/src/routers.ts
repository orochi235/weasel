/**
 * The routers an edge is drawn with: functions from two resolved ends and the
 * waypoints between them to the points the edge runs through. `edge` resolves
 * the ends and calls one by the key the edge names.
 *
 * A router is generic over its point type `P`, a plane `Vec2` by default.
 * `straight` takes any; `bezier` is `bezierFor` over `Vec2`, and runs in any
 * dimension given the point's components. `orthogonal` and `avoid` are
 * axis-aligned in a plane, so they are `Vec2` only.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { PORT_REACH, distance, dot, portCurvePoints } from '@weasel-js/geom/nd';
import type { Rect } from '@weasel-js/geom';
import { facingAxis, followsFacing, jogBetween, samePoint } from './routeJog';
import { routeHolds } from './avoid/holds';
import type { Port } from './types';

/** What a router is given: the two resolved ends, the author's waypoints
 *  between them, and the route stored on the edge, when it holds one. */
export interface RouteRequest<P = Vec2> {
  from: Port<P>;
  to: Port<P>;
  waypoints: readonly P[];
  route?: readonly P[] | undefined;
  /** Plane bounds used for clearance when an endpoint needs an orthogonal jog. */
  fromBox?: Rect | undefined;
  toBox?: Rect | undefined;
}

/** A router returns the points the edge runs through, `from.point` first and
 *  `to.point` last. */
export type Router<P = Vec2> = (req: RouteRequest<P>) => readonly P[];

/** The straight run between the two ends, through any waypoints, in any dimension. */
export const straight = <P = Vec2>(req: RouteRequest<P>): readonly P[] => [req.from.point, ...req.waypoints, req.to.point];

/** An axis-aligned route with signed departures from and approaches to its ports. */
export const orthogonal: Router = (req) => {
  const stops = [req.from.point, ...req.waypoints, req.to.point];
  const first = stops.findIndex((p) => !samePoint(p, req.from.point));
  let last = stops.length - 1;
  while (last > 0 && samePoint(stops[last - 1]!, req.to.point)) last--;
  const out: Vec2[] = [stops[0]!];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!, b = stops[i]!;
    if (samePoint(a, b)) {
      out.push(b);
      continue;
    }
    const from = i === first ? facingAxis(req.from.normal) : null;
    const to = i === last ? facingAxis(req.to.normal) : null;
    let j = out.length - 2;
    while (j >= 0 && samePoint(out[j]!, a)) j--;
    const prev = out[j] ?? null;
    const leaveHorizontal = i === first ? from?.axis !== 'y' : prev?.y === a.y;
    const arriveHorizontal = to === null ? !leaveHorizontal : to.axis === 'x';
    const leg = orthogonalLeg(a, b, leaveHorizontal, arriveHorizontal, prev);
    if (followsFacing(a, leg[0]!, from) && followsFacing(b, leg.length > 1 ? leg[leg.length - 2]! : a, to)) {
      out.push(...leg);
    } else {
      out.push(...jogBetween(
        { point: a, facing: from, box: i === first ? req.fromBox : undefined },
        { point: b, facing: to, box: i === last ? req.toBox : undefined },
      ));
    }
  }
  return out;
};

function orthogonalLeg(a: Vec2, b: Vec2, leaveHorizontal: boolean, arriveHorizontal: boolean, prev: Vec2 | null): Vec2[] {
  if (a.x === b.x || a.y === b.y) return [b];
  if (leaveHorizontal !== arriveHorizontal) return [leaveHorizontal ? { x: b.x, y: a.y } : { x: a.x, y: b.y }, b];
  // Turn immediately when the previous leg overshot this stop.
  if (leaveHorizontal) {
    const mid = midway(a.x, b.x);
    return prev !== null && (mid - a.x) * (a.x - prev.x) < 0
      ? [{ x: a.x, y: b.y }, b]
      : [{ x: mid, y: a.y }, { x: mid, y: b.y }, b];
  }
  const mid = midway(a.y, b.y);
  return prev !== null && (mid - a.y) * (a.y - prev.y) < 0
    ? [{ x: b.x, y: a.y }, b]
    : [{ x: a.x, y: mid }, { x: b.x, y: mid }, b];
}

/** Halfway from `a` to `b`, finite wherever both are. */
function midway(a: number, b: number): number {
  const m = (a + b) / 2;
  return Number.isFinite(m) ? m : a / 2 + b / 2;
}

/** `b - a`, component-wise. */
const minus = (b: readonly number[], a: readonly number[]): number[] => b.map((v, i) => v - a[i]!);

/** The unit vector from `a` to `b`, or null where they coincide; finite wherever both are. */
function direction(a: readonly number[], b: readonly number[]): number[] | null {
  let d = minus(b, a);
  let len = distance(a, b);
  if (!Number.isFinite(len)) {
    const [qa, qb] = [a.map((v) => v / 4), b.map((v) => v / 4)];
    d = minus(qb, qa);
    len = distance(qa, qb);
  }
  return len === 0 ? null : d.map((v) => v / len);
}

/** How a router reads a point as numbers, and writes numbers back as one. */
export interface PointComponents<P> {
  of(point: P): readonly number[];
  point(components: readonly number[]): P;
}

/** A plane point's components, `[x, y]`. */
export const VEC2_COMPONENTS: PointComponents<Vec2> = {
  of: (p) => [p.x, p.y],
  point: ([x, y]) => ({ x: x!, y: y! }),
};

/**
 * A smooth route over points of any dimension, sampled into points.
 *
 * Each leg is a cubic that leaves along the departing end's normal and arrives
 * against the receiving one's, and passes each waypoint without a corner.
 * Sampled rather than emitted as curve commands so every router returns the
 * same thing.
 */
export function bezierFor<P>(components: PointComponents<P>): Router<P> {
  return (req) => {
    const stops = [req.from.point, ...req.waypoints, req.to.point].map((p) => components.of(p));
    const out: P[] = [req.from.point];
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1]!;
      const b = stops[i]!;
      const outN = i === 1 ? componentsOf(components, req.from.normal) : through(stops, i - 1);
      const inN = i === stops.length - 1 ? componentsOf(components, req.to.normal) : negated(through(stops, i, true));
      const leg = portCurvePoints(a, b, outN, inN, BEZIER_SAMPLES, legReach(a, b, outN, inN));
      for (const p of leg) out.push(components.point(p));
    }
    return out;
  };
}

const componentsOf = <P>(components: PointComponents<P>, p: P | null): readonly number[] | null =>
  (p == null ? null : components.of(p));

/** {@link bezierFor} on the plane. */
export const bezier: Router = bezierFor(VEC2_COMPONENTS);

const BEZIER_SAMPLES = 16;

/**
 * How far a leg's control points reach, as `portCurvePoints` reads it. Where
 * the leg leaves and arrives along one axis, facing on, the reach goes no
 * further along that axis than the leg travels, so the curve stays between
 * its two ends there rather than swinging past them into whatever sits beside
 * either: a long leg between two near ranks otherwise sweeps through the rank
 * it left.
 */
function legReach(
  a: readonly number[], b: readonly number[], outN: readonly number[] | null, inN: readonly number[] | null,
): number {
  if (outN === null || inN === null || dot(outN, inN) > -0.999) return PORT_REACH;
  const chord = distance(a, b);
  if (chord === 0) return PORT_REACH;
  let along = dot(minus(b, a), outN) / chord;
  if (!Number.isFinite(along)) {
    const d = direction(a, b);
    along = d === null ? 0 : dot(d, outN);
  }
  return along > 0 ? Math.min(PORT_REACH, along) : PORT_REACH;
}

/**
 * The direction a smooth route passes an interior stop: along the straight run
 * it makes with a neighboring waypoint that differs from it along one axis
 * only, else from the stop before it toward the one after. Two such waypoints
 * are a run the route was meant to hold, the way `layered` lays one through
 * each rank.
 */
function through(stops: readonly (readonly number[])[], i: number, arriving = false): number[] | null {
  const last = stops.length - 1;
  const run = (a: number, b: number) => a >= 1 && b <= last - 1 && alongOneAxis(stops[a]!, stops[b]!);
  if (run(i, i + 1)) {
    const outgoing = direction(stops[i]!, stops[i + 1]!);
    if (arriving && outgoing !== null && run(i - 1, i)) {
      const incoming = direction(stops[i - 1]!, stops[i]!);
      if (incoming !== null && dot(incoming, outgoing) < 0) return incoming;
    }
    return outgoing;
  }
  if (run(i - 1, i)) return direction(stops[i - 1]!, stops[i]!);
  return direction(stops[i - 1]!, stops[i + 1]!);
}

/** Whether `a` and `b` differ in at most one component. */
function alongOneAxis(a: readonly number[], b: readonly number[]): boolean {
  let differ = 0;
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k] && ++differ > 1) return false;
  return true;
}

const negated = (v: number[] | null): number[] | null => (v === null ? null : v.map((c) => -c));

/**
 * The route the obstacle-avoiding router stored on the edge, while it still
 * fits the ends and passes every waypoint; else `orthogonal` through the stops,
 * so an end moved by something that did not reroute still draws sensibly.
 * The route itself is computed at edit time (`useAvoidRouting`).
 */
export const avoid: Router = (req) =>
  (req.route !== undefined && routeHolds(req.from, req.to, req.waypoints, req.route)
    ? [req.from.point, ...req.route, req.to.point]
    : orthogonal(req));

/** The routers this package ships. A consumer's own go in the same shape. */
export const ROUTERS: Readonly<Record<string, Router>> = Object.freeze({
  straight: straight as Router,
  orthogonal,
  bezier,
  avoid,
});
