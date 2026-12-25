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
import type { Graph, GraphCluster } from '../graph';
import type { Bounds } from '../outline';
import { unionRects } from '@weasel-js/geom';
import { boxAround } from '../cluster';
import { entersBox } from '../avoid/segmentBox';
import { grownBy } from '../footprint';
import { center, coordOf, extent, pointOn, type LayoutAxes, type LayoutDirection, type LayoutPorts, type PlaneAxis } from '../layout';
import { FACES, hasCompassPort, type Compass } from '../route';
import { graphPortSites } from './expand';

/** What {@link levelRoutes} reads. */
export interface LevelInput {
  graph: Graph;
  /** Where each node finishes. */
  boxes: ReadonlyMap<string, Bounds>;
  axes: LayoutAxes;
  direction?: LayoutDirection;
  rankGap: number;
}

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
  const clusters = clusterBoxes(graph, boxes);
  for (const e of graph.edges) {
    const id = e.origin?.id ?? e.id;
    if (seen.has(id)) continue;
    seen.add(id);
    // Its route is its author's, which layout leaves alone.
    if (e.authored) continue;
    const from = e.origin?.from ?? e.from;
    const to = e.origin?.to ?? e.to;
    const a = boxes.get(from);
    const b = boxes.get(to);
    if (from === to || a === undefined || b === undefined) continue;
    if (!overlaps(spanOf(a, axes.rank), spanOf(b, axes.rank)) || overlaps(spanOf(a, axes.cross), spanOf(b, axes.cross))) continue;
    const others = [...boxes].filter(([n]) => n !== from && n !== to).map(([, box]) => box);
    for (const { cluster, box } of clusters) if (!cluster.members.includes(from) && !cluster.members.includes(to)) others.push(box);
    const sides = SIDES[axes.cross];
    const ahead = center(a, axes.cross) < center(b, axes.cross);
    const facing = [ahead ? sides.high : sides.low, ahead ? sides.low : sides.high] as const;
    const faces = FACES[input.direction ?? 'down'];
    const clear = (points: readonly Vec2[]) => points.slice(1).every((p, i) => !others.some((o) => entersBox(points[i]!, p, o)));
    const ends = (f: Compass, t: Compass) => [
      endPoint(graph, from, a, e.origin === undefined ? e.fromPort : undefined, f),
      endPoint(graph, to, b, e.origin === undefined ? e.toPort : undefined, t),
    ] as const;
    if (clear(ends(...facing))) {
      out.ports.set(id, named(graph, [from, facing[0]], [to, facing[1]]));
      continue;
    }
    for (const [face, sign] of [[faces.out, axes.sign], [faces.in, -axes.sign]] as const) {
      const [start, end] = ends(face, face);
      const waypoints = around(a, b, start, end, others, axes, sign, input.rankGap);
      if (!clear([start, ...waypoints, end])) continue;
      out.ports.set(id, named(graph, [from, face], [to, face]));
      out.waypoints.set(id, waypoints);
      break;
    }
  }
  return out;
}

/** Each cluster's box around where its members finish, nested boxes
 *  included, as `clusterDerivePose` draws it. */
function clusterBoxes(graph: Graph, boxes: ReadonlyMap<string, Bounds>): { cluster: GraphCluster; box: Bounds }[] {
  const clusters = graph.clusters ?? [];
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const depth = (g: GraphCluster): number => (g.parent === undefined || !byId.has(g.parent) ? 0 : 1 + depth(byId.get(g.parent)!));
  const built = new Map<string, Bounds>();
  // Innermost first, so a parent's box takes in its children's.
  for (const g of [...clusters].sort((p, q) => depth(q) - depth(p))) {
    const nodes = g.members.flatMap((id) => {
      const box = boxes.get(id);
      return box === undefined ? [] : [grownBy(box, graph.node(id)?.margin)];
    });
    const union = unionRects([...nodes, ...clusters.filter((c) => c.parent === g.id).flatMap((c) => built.get(c.id) ?? [])]);
    if (union !== null) built.set(g.id, boxAround(union, g));
  }
  return clusters.filter((g) => built.has(g.id)).map((g) => ({ cluster: g, box: built.get(g.id)! }));
}

/** The ports each end has by the name given. */
function named(graph: Graph, [from, f]: [string, Compass], [to, t]: [string, Compass]): LayoutPorts {
  const has = (id: string, face: Compass) => {
    const node = graph.node(id);
    return node !== undefined && hasCompassPort(node, face);
  };
  return { ...(has(from, f) ? { from: f } : {}), ...(has(to, t) ? { to: t } : {}) };
}

/** The authored port or the facing port the new layout would use. */
function endPoint(graph: Graph, id: string, box: Bounds, authored: string | undefined, face: Compass): Vec2 {
  const node = graph.node(id);
  const port = authored ?? face;
  const site = node === undefined ? undefined : graphPortSites(node, box, port)[0];
  if (site !== undefined) return site.point;
  const axis = face === 'e' || face === 'w' ? 0 : 1;
  const span = spanOf(box, axis);
  return pointOn(axis, face === 'e' || face === 's' ? span.hi : span.lo, center(box, axis === 0 ? 1 : 0));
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
