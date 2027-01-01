/**
 * Edges between two nodes level with each other along the rank axis.
 *
 * Ranking puts every edge's ends in different ranks, but a pin stays where its
 * author put it, so two ends can still finish side by side. Leaving by the
 * faces toward the next and last rank, such an edge would loop out and back
 * round; it runs straight across between their facing sides instead, or,
 * when a node or a cluster neither is in sits between them, out past both on
 * the side toward the next rank and back.
 */
import type { Vec2 } from '@weasel-js/core/math';
import type { Graph, GraphCluster, GraphNode } from '../graph';
import type { Bounds } from '../outline';
import { unionRects } from '@weasel-js/geom';
import { boxAround } from '../cluster';
import { entersBox } from '../avoid/segmentBox';
import { center, coordOf, extent, pointOn, type LayoutAxes, type LayoutDirection, type LayoutPorts, type PlaneAxis } from '../layout';
import { FACES, hasCompassPort, type Compass } from '../route';
import { endAims } from '../endAims';
import { centerOfBounds } from '../layoutFrame';
import { portSitesOf, portsOf, resolvePort, type PlacedPort } from '../ports';

/** What {@link levelRoutes} reads. */
export interface LevelInput {
  graph: Graph;
  /** Where each node finishes. */
  boxes: ReadonlyMap<string, Bounds>;
  axes: LayoutAxes;
  direction?: LayoutDirection;
  rankGap: number;
  labelBoxes?: readonly ClusterLabelBox[];
}

export interface ClusterLabelBox { cluster: string; box: Bounds }

/** The ports, and the waypoints where it goes around, of each edge between
 *  two level nodes, keyed by the edge's id as drawn. */
export interface LevelRoutes {
  ports: Map<string, LayoutPorts>;
  waypoints: Map<string, Vec2[]>;
}

/** The compass faces toward low and high cross coordinates. */
const SIDES = [{ low: 'w', high: 'e' }, { low: 'n', high: 's' }] as const;

interface Span {
  lo: number;
  hi: number;
}

const spanOf = (b: Bounds, axis: PlaneAxis): Span => {
  const lo = coordOf(b, axis);
  return { lo, hi: lo + extent(b, axis) };
};
const overlaps = (p: Span, q: Span): boolean => p.lo < q.hi && q.lo < p.hi;

/** Routes for every edge between two nodes level along the rank axis and
 *  apart across it. */
export function levelRoutes(input: LevelInput): LevelRoutes {
  const { graph, boxes, axes } = input;
  const out: LevelRoutes = { ports: new Map(), waypoints: new Map() };
  const seen = new Set<string>();
  const clusters = clusterBoxes(graph, boxes, input.labelBoxes);
  const clustersById = new Map(clusters.map((entry) => [entry.cluster.id, entry]));
  for (const e of graph.edges) {
    const id = e.origin?.id ?? e.id;
    if (seen.has(id)) continue;
    seen.add(id);
    // Its route is its author's, which layout leaves alone.
    if (e.authored) continue;
    const from = e.origin?.from ?? e.from;
    const to = e.origin?.to ?? e.to;
    const fromCluster = clustersById.get(from);
    const toCluster = clustersById.get(to);
    const a = fromCluster?.box ?? boxes.get(from);
    const b = toCluster?.box ?? boxes.get(to);
    const source = fromCluster?.cluster ?? graph.node(from);
    const target = toCluster?.cluster ?? graph.node(to);
    if (from === to || !a || !b || !source || !target) continue;
    if (!overlaps(spanOf(a, axes.rank), spanOf(b, axes.rank)) || overlaps(spanOf(a, axes.cross), spanOf(b, axes.cross))) continue;
    const others: Bounds[] = [];
    for (const [id, box] of boxes) {
      if (id === from || id === to || fromCluster?.cluster.members.includes(id) || toCluster?.cluster.members.includes(id)) continue;
      others.push(box);
    }
    for (const { cluster, box } of clusters) {
      if (cluster.id === from || cluster.id === to || cluster.members.includes(from) || cluster.members.includes(to)) continue;
      if (fromCluster?.cluster.members.includes(cluster.id) || toCluster?.cluster.members.includes(cluster.id)) continue;
      others.push(box);
    }
    const sides = SIDES[axes.cross];
    const ahead = center(a, axes.cross) < center(b, axes.cross);
    const facing = [ahead ? sides.high : sides.low, ahead ? sides.low : sides.high] as const;
    const faces = FACES[input.direction ?? 'down'];
    const ports = (f: Compass, t: Compass): LayoutPorts => ({
      ...(hasCompassPort(source, f) ? { from: f } : {}),
      ...(hasCompassPort(target, t) ? { to: t } : {}),
    });
    const ends = (named: LayoutPorts, waypoints: Vec2[] = []) => {
      const aims = endAims(centerOfBounds(a), centerOfBounds(b), waypoints);
      return [
        endPoint(source, a, (e.origin ? e.origin.fromPort : e.fromPort) ?? named.from, aims.from),
        endPoint(target, b, (e.origin ? e.origin.toPort : e.toPort) ?? named.to, aims.to),
      ] as const;
    };
    const direct = ports(...facing);
    const [start, end] = ends(direct);
    if (clearRoute(start, end, [], a, b, others)) {
      out.ports.set(id, direct);
      continue;
    }
    for (const [face, sign] of [[faces.out, axes.sign], [faces.in, -axes.sign]] as const) {
      const named = ports(face, face);
      const [first, last] = ends(named);
      const waypoints = around(a, b, first.point, last.point, others, axes, sign, input.rankGap);
      const [start, end] = ends(named, waypoints);
      if (!clearRoute(start, end, waypoints, a, b, others)) continue;
      out.ports.set(id, named);
      out.waypoints.set(id, waypoints);
      break;
    }
  }
  return out;
}

/** Each cluster's box around where its members finish, nested boxes
 *  included, as `clusterDerivePose` draws it. */
function clusterBoxes(graph: Graph, boxes: ReadonlyMap<string, Bounds>, labels: readonly ClusterLabelBox[] = []): { cluster: GraphCluster; box: Bounds }[] {
  const clusters = graph.clusters ?? [];
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const depth = (g: GraphCluster): number => (g.parent === undefined || !byId.has(g.parent) ? 0 : 1 + depth(byId.get(g.parent)!));
  const built = new Map<string, Bounds>();
  const labelBoxes = new Map<string, Bounds[]>();
  for (const { cluster, box } of labels) {
    const held = labelBoxes.get(cluster);
    if (held) held.push(box);
    else labelBoxes.set(cluster, [box]);
  }
  // Innermost first, so a parent's box takes in its children's.
  for (const g of [...clusters].sort((p, q) => depth(q) - depth(p))) {
    const nodes = g.members.flatMap((id) => {
      const box = boxes.get(id);
      return box === undefined ? [] : [box];
    });
    const union = unionRects([...nodes, ...(labelBoxes.get(g.id) ?? []), ...clusters.filter((c) => c.parent === g.id).flatMap((c) => built.get(c.id) ?? [])]);
    if (union !== null) built.set(g.id, boxAround(union, g));
  }
  return clusters.filter((g) => built.has(g.id)).map((g) => ({ cluster: g, box: built.get(g.id)! }));
}

function endPoint(node: GraphNode | GraphCluster, box: Bounds, name: string | undefined, aim: Vec2): PlacedPort {
  const dep = { id: node.id, kind: 'mark' as const, data: null };
  const { ports, outline, labeled } = node;
  const opts = { read: () => ({ ports, outline, labeled }) };
  return resolvePort(name, aim, (id) => portSitesOf(dep, box, id, opts), () => portsOf(dep, box, opts))
    ?? { point: centerOfBounds(box), normal: null };
}

function leaves(port: PlacedPort, next: Vec2, box: Bounds): boolean {
  const { point, normal } = port;
  if (!entersBox(point, next, box)) return true;
  if (!entersBox(point, point, box)) return false;
  return normal === null || normal.x * (next.x - point.x) + normal.y * (next.y - point.y) > 0;
}

function clearRoute(start: PlacedPort, end: PlacedPort, bends: readonly Vec2[], a: Bounds, b: Bounds, others: readonly Bounds[]): boolean {
  const points = [start.point, ...bends, end.point];
  for (let i = 0; i < points.length - 1; i++) {
    const prev = points[i]!;
    const p = points[i + 1]!;
    if (i === 0 ? !leaves(start, p, a) : entersBox(prev, p, a)) return false;
    if (i === bends.length ? !leaves(end, prev, b) : entersBox(prev, p, b)) return false;
    for (const box of others) if (entersBox(prev, p, box)) return false;
  }
  return true;
}

/**
 * Two waypoints past whichever of `a`, `b` and the boxes the run between them
 * would cross reaches furthest toward the next rank, one beyond each end's
 * middle: half `rankGap` out, or half way to the nearest box beyond in the way
 * of the run.
 */
function around(a: Bounds, b: Bounds, start: Vec2, end: Vec2, others: readonly Bounds[], axes: LayoutAxes, sign: number, rankGap: number): Vec2[] {
  const ahead = (box: Bounds) => (sign === 1 ? spanOf(box, axes.rank).hi : -spanOf(box, axes.rank).lo);
  const behind = (box: Bounds) => (sign === 1 ? spanOf(box, axes.rank).lo : -spanOf(box, axes.rank).hi);
  const [ma, mb] = [coordOf(start, axes.cross), coordOf(end, axes.cross)];
  const run = { lo: Math.min(ma, mb), hi: Math.max(ma, mb) };
  const inRun = others.filter((o) => {
    const c = spanOf(o, axes.cross);
    return c.lo <= run.hi && c.hi >= run.lo;
  });
  let edge = Math.max(ahead(a), ahead(b));
  for (let moved = true; moved; ) {
    moved = false;
    for (const o of inRun) {
      if (behind(o) <= edge && ahead(o) > edge) [edge, moved] = [ahead(o), true];
    }
  }
  let standoff = rankGap / 2;
  for (const o of inRun) {
    const room = behind(o) - edge;
    if (room > 0) standoff = Math.min(standoff, room / 2);
  }
  const rank = sign * (edge + standoff);
  const point = (cross: number): Vec2 => pointOn(axes.cross, cross, rank);
  return [point(ma), point(mb)];
}
