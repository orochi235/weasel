/**
 * Which connectors an update has to reroute: those attached to a changed
 * shape, those whose route meets a changed obstacle's old or new inflated
 * bounds, those whose stops changed, those it has never routed, and those
 * holding no route.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { rectsEqual } from '@weasel-js/geom';
import { endAims } from '../endAims';
import { centerOfBounds } from '../layoutFrame';
import { facing, siteToward } from '../ports';
import { avoid } from '../routers';
import { SegmentIndex } from './segments';
import { obstacleKey, type AvoidEdge, type AvoidEnd, type AvoidObstacle, type AvoidPort, type Box } from './types';

export function sameObstacle(a: AvoidObstacle, b: AvoidObstacle): boolean {
  if (a.kind !== b.kind || a.edge !== b.edge || !rectsEqual(a.box, b.box)) return false;
  const am = a.members;
  const bm = b.members;
  if (am === bm) return true;
  if (am === undefined || bm === undefined || am.size !== bm.size) return false;
  for (const id of am) if (!bm.has(id)) return false;
  return true;
}

/** The ids of obstacles that differ between `before` and `now`, and the old
 *  and new boxes of each, grown by `inflate`: the room routes keep from it. */
export function changedObstacles(
  before: ReadonlyMap<string, AvoidObstacle>,
  now: readonly AvoidObstacle[],
  inflate: (o: AvoidObstacle) => Box = (o) => o.box,
): { ids: Set<string>; boxes: Box[] } {
  const ids = new Set<string>();
  const boxes: Box[] = [];
  const seen = new Set<string>();
  for (const o of now) {
    const key = obstacleKey(o);
    seen.add(key);
    const was = before.get(key);
    if (was !== undefined && sameObstacle(was, o)) continue;
    ids.add(key);
    boxes.push(inflate(o));
    if (was !== undefined) boxes.push(inflate(was));
  }
  for (const [id, was] of before) {
    if (seen.has(id)) continue;
    ids.add(id);
    boxes.push(inflate(was));
  }
  return { ids, boxes };
}

const portKey = (p: AvoidPort) => `${p.point.x},${p.point.y},${p.normal.x},${p.normal.y}`;

const endKey = ({ node, ports, box, sites }: AvoidEnd) =>
  `${node}:${ports.map(portKey).join(';')}:${box === undefined ? '' : `${box.x},${box.y},${box.width},${box.height}`}:${sites === true}`;

/** What an edge's route depends on besides the obstacles: its ends and stops. */
export const stopsKey = (e: AvoidEdge): string =>
  `${endKey(e.from)}|${endKey(e.to)}|${(e.waypoints ?? []).map((w) => `${w.x},${w.y}`).join(';')}`;

/** The middle of the shape `end` is on: its box's, else its ports'. */
const middleOf = ({ box, ports }: AvoidEnd): Vec2 => (box !== undefined ? centerOfBounds(box) : {
  x: ports.reduce((s, p) => s + p.point.x, 0) / Math.max(1, ports.length),
  y: ports.reduce((s, p) => s + p.point.y, 0) / Math.max(1, ports.length),
});

const portToward = ({ ports, sites }: AvoidEnd, toward: Vec2): AvoidPort | undefined =>
  (sites === true ? siteToward(ports, toward) : facing(ports, toward));

/** `edge`'s route with its ends, as `edgeRouter` draws it: its stored route
 *  while that fits, else the line it falls back to. */
export function fullRoute(edge: AvoidEdge): Vec2[] {
  const { route, waypoints = [] } = edge;
  const aims = endAims(middleOf(edge.from), middleOf(edge.to), waypoints, route);
  const from = portToward(edge.from, aims.from);
  const to = portToward(edge.to, aims.to);
  if (from === undefined || to === undefined) return [...(from ? [from.point] : []), ...(route ?? waypoints), ...(to ? [to.point] : [])];
  return [...avoid({
    from: { ...from, id: '', nodeId: edge.from.node }, to: { ...to, id: '', nodeId: edge.to.node },
    waypoints, route, fromBox: edge.from.box, toBox: edge.to.box,
  })];
}

/** `edge` holding `route`, or none, as it falls back when no path is found, for null. */
export function holding(edge: AvoidEdge, route: Vec2[] | null): AvoidEdge {
  const { route: _r, ...rest } = edge;
  return route === null ? rest : { ...rest, route };
}

/** What an update reroutes, most urgent first: connectors attached to a
 *  changed shape or with changed stops, or holding no route but those in
 *  `pathless`, which found none when last routed; then those with one of
 *  their `routes` meeting a changed obstacle's box, inflated as
 *  {@link changedObstacles} answers it, and each of `pathless` once any
 *  obstacle changed, since a search can reach anywhere in the scene. */
export function dirtyEdges(
  edges: readonly AvoidEdge[],
  keys: ReadonlyMap<string, string>,
  changed: { ids: ReadonlySet<string>; boxes: readonly Box[] },
  routes: (edge: AvoidEdge) => readonly (readonly Vec2[])[],
  pathless: ReadonlySet<string> = new Set(),
): AvoidEdge[] {
  const first: AvoidEdge[] = [];
  const meeting = new Set<string>();
  if (changed.boxes.length > 0) {
    const index = new SegmentIndex();
    for (const e of edges) for (const r of routes(e)) index.add(e.id, r);
    for (const box of changed.boxes) index.edgesMeeting(box, meeting);
  }
  const rest: AvoidEdge[] = [];
  for (const e of edges) {
    const attached = changed.ids.has(obstacleKey({ id: e.from.node })) || changed.ids.has(obstacleKey({ id: e.to.node }));
    if (attached || keys.get(e.id) !== stopsKey(e) || (e.route === undefined && !pathless.has(e.id))) first.push(e);
    else if (meeting.has(e.id) || (pathless.has(e.id) && changed.ids.size > 0)) rest.push(e);
  }
  return [...first, ...rest];
}
