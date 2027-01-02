/**
 * One connector's whole route: a stub off each port, then a leg per pair of
 * stops, each searched in a window that doubles on failure.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import { simplifyStops } from '../polyline';
import { finiteBox, searchWindow, within } from './grid';
import { entersBox } from './segmentBox';
import type { ObstacleIndex } from './obstacles';
import { ENCLOSED, searchLeg, type LegResult, type LegSource, type LegTarget } from './search';
import type { SegmentIndex } from './segments';
import { dirOf, type Dir } from './turns';
import { blocks, obstacleKey, type AvoidEdge, type AvoidEnd, type AvoidPort, type Box, type ResolvedAvoidOptions } from './types';

/** What routing one connector reads besides the connector. */
export interface EdgeRouteContext {
  index: ObstacleIndex;
  options: ResolvedAvoidOptions;
  /** The most a search window grows to. */
  limit: Box;
  /** Other connectors' routes to count crossings against; absent, none count. */
  crossings?: SegmentIndex | undefined;
}

export function exitOf(port: AvoidPort, clearance: number, box: Box | undefined): Vec2 {
  const len = Math.hypot(port.normal.x, port.normal.y) || 1;
  const dx = port.normal.x / len;
  const dy = port.normal.y / len;
  const { x, y } = port.point;
  let distance = clearance + 1;
  const exit = { x: x + dx * distance, y: y + dy * distance };
  if (box !== undefined && exit.x >= box.x && exit.x <= box.x + box.width
    && exit.y >= box.y && exit.y <= box.y + box.height) {
    const tx = dx === 0 ? Infinity : ((dx > 0 ? box.x + box.width : box.x) - x) / dx;
    const ty = dy === 0 ? Infinity : ((dy > 0 ? box.y + box.height : box.y) - y) / dy;
    const leave = Math.min(tx, ty);
    if (Number.isFinite(leave)) distance = Math.max(distance, leave + 1);
  }
  return { x: x + dx * distance, y: y + dy * distance };
}

function exitsOf(end: AvoidEnd, edge: AvoidEdge, ctx: EdgeRouteContext) {
  const ownKey = obstacleKey({ id: end.node });
  const own = ctx.index.get(ownKey)?.box;
  const exits = end.ports.map((port) => ({ port, point: exitOf(port, ctx.options.clearance, own) }));
  if (exits.length < 2) return exits;
  const blocking = ctx.index.forEdge(edge);
  const clear = exits.filter(({ port, point }) => {
    // The search cannot start inside another obstacle's clearance, so such a port is no way out.
    if (blocking.inside(point.x, point.y)) return false;
    const a = port.point;
    const probe = { x: Math.min(a.x, point.x), y: Math.min(a.y, point.y), width: Math.abs(a.x - point.x), height: Math.abs(a.y - point.y) };
    return !ctx.index.near(probe).some(({ obstacle }) =>
      obstacleKey(obstacle) !== ownKey && blocks(obstacle, edge) && entersBox(a, point, obstacle.box));
  });
  return clear.length === 0 ? exits : clear;
}

const reversed = (v: Vec2): Vec2 => ({ x: -v.x, y: -v.y });

/**
 * `edge`'s route from its `from` port to its `to` port, both included, or
 * null when some leg has no path within the largest window. The route passes
 * each waypoint as a vertex of its own.
 */
export function routeEdge(edge: AvoidEdge, ctx: EdgeRouteContext): Vec2[] | null {
  const { clearance, bendPenalty, crossPenalty, margin } = ctx.options;
  const fromPorts = exitsOf(edge.from, edge, ctx);
  const toPorts = exitsOf(edge.to, edge, ctx);
  if (fromPorts.length === 0 || toPorts.length === 0) return null;
  const obstacles = ctx.index.forEdge(edge);
  const waypoints = edge.waypoints ?? [];
  const crossings = ctx.crossings === undefined ? undefined : { index: ctx.crossings, penalty: crossPenalty };

  const legs: Vec2[][] = [];
  let fromPort: AvoidPort | null = null;
  let toPort: AvoidPort | null = null;
  let heading: Dir = 0;
  for (let k = 0; k <= waypoints.length; k++) {
    const sources: LegSource[] = k === 0
      ? fromPorts.map(({ port, point }) => ({ point, heading: dirOf(port.normal) }))
      : [{ point: waypoints[k - 1]!, heading }];
    const targets: LegTarget[] = k === waypoints.length
      ? toPorts.map(({ port, point }) => ({ point, arrive: dirOf(reversed(port.normal)) }))
      : [{ point: waypoints[k]!, arrive: null }];
    const points = [...sources.map((s) => s.point), ...targets.map((t) => t.point)];
    let grow = Math.max(margin, 0);
    let found: LegResult | typeof ENCLOSED | null = null;
    for (;;) {
      const window = searchWindow(points, grow);
      found = searchLeg(sources, targets, { edge: edge.id, obstacles, window, bendPenalty, crossings });
      // A limit no window reaches, NaN or infinite, ends the growing once the window itself overflows.
      if (found !== null || within(ctx.limit, window) || !finiteBox(window)) break;
      // A margin of 0 would double to 0 forever.
      grow = grow > 0 ? grow * 2 : Math.max(clearance, 1);
    }
    if (found === null || found === ENCLOSED) return null;
    if (k === 0) fromPort = fromPorts[found.source]!.port;
    if (k === waypoints.length) toPort = toPorts[found.target]!.port;
    heading = found.arrive;
    legs.push(found.points);
  }
  legs[0] = [fromPort!.point, ...legs[0]!];
  legs[legs.length - 1] = [...legs[legs.length - 1]!, toPort!.point];
  const out: Vec2[] = [];
  for (const leg of legs) {
    const simple = simplifyStops(leg);
    out.push(...(out.length === 0 ? simple : simple.slice(1)));
  }
  return out;
}
