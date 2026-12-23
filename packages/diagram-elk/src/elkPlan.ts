/**
 * The adapter: lay a diagram's `Graph` out with ELK and answer with a
 * `LayoutPlan`, so the result goes through `applyLayout` and `routesOf` like
 * any of the diagram package's own layouts.
 *
 * ELK answers asynchronously, so this is not a `LayoutFn`. It is a
 * `LayoutPlanner` instead, through `elkPlanner`: a live run, and so
 * `DiagramView.layout`, asks it once and eases to its answer.
 */
import type { Vec2 } from '@weasel-js/core/math';
import {
  anchorOffset,
  DEFAULT_NODE_GAP,
  DEFAULT_RANK_GAP,
  pinnedSet,
  plannerPlan,
  movesFrom,
  type Bounds,
  type Graph,
  type LayoutDirection,
  type LayoutOptions,
  type LayoutPlan,
  type LayoutPlanner,
  type LayoutPorts,
  type LayoutResult,
} from '@weasel-js/diagram/layout';
import { nearestOnSegment } from '@weasel-js/geom';
import type { ELK } from 'elkjs/lib/elk-api.js';
import { dedupe, fromElk, type ElkPlacement } from './fromElk';
import { drawnEdges, portPoints, toElk, type DrawnEdge } from './toElk';

/** Anything with ELK's `layout`: the bundled instance, or one on a worker. */
export type ElkRunner = Pick<ELK, 'layout'>;

/** {@link elkPlan}'s options: the diagram's own, read as ELK's nearest
 *  equivalents, and a way through to everything else ELK takes. */
export interface ElkLayoutOptions extends Omit<LayoutOptions, 'order' | 'chain' | 'chainSide' | 'grid'> {
  /** The ELK to run on. Default: elkjs's bundled build, loaded on first use
   *  and run on the calling thread. Pass one built on `elk-worker` to keep a
   *  large layout off it. */
  elk?: ElkRunner;
  /** ELK options for the root, applied over the ones this derives from the
   *  rest, under any id ELK takes for them. Default algorithm
   *  `elk.layered`, placing nodes by network simplex. `elk.json.shapeCoords`
   *  and `elk.json.edgeCoords` stay `ROOT`: the answer is read in one frame.
   *  `elk.edgeRouting: SPLINES` is rejected, since a route is read as a polyline. */
  elkOptions?: Record<string, string>;
}

/** {@link elkPlan}'s answer: a layout plan, and what else ELK placed. */
export interface ElkPlan extends LayoutPlan {
  /** Each cluster's box, in world coordinates. The diagram derives a box from
   *  its members, so nothing writes these; they are what ELK left room for. */
  clusters: ReadonlyMap<string, Bounds>;
  /** Each routed edge end to end, keyed by the edge as drawn. `waypoints` is
   *  the same route without its two ends. */
  routes: ReadonlyMap<string, readonly Vec2[]>;
  /** Pinned nodes ELK put somewhere else. Only the first pin holds: the
   *  layout is translated onto it, and ELK has no way to be told the rest.
   *  An edge at one, or at a cluster holding one, gets no route, label point
   *  or port back, since ELK routed it to where it put the node. */
  unheld: ReadonlySet<string>;
}

const ROUTING = 'elk.edgeRouting';
const DIRECTIONS: Record<LayoutDirection, string> = { down: 'DOWN', up: 'UP', right: 'RIGHT', left: 'LEFT' };

/** The ELK options a run starts from, before `opts.elkOptions`. */
export function elkRootOptions(opts: ElkLayoutOptions = {}): Record<string, string> {
  const spacing = String(opts.nodeGap ?? DEFAULT_NODE_GAP);
  const derived: Record<string, string> = {
    'elk.algorithm': 'layered',
    // ELK's default, Brandes–Köpf, can run a long edge's straight chain past the drawing's outermost node.
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.direction': DIRECTIONS[opts.direction ?? 'down'],
    'elk.spacing.nodeNode': spacing,
    'elk.layered.spacing.nodeNodeBetweenLayers': String(opts.rankGap ?? DEFAULT_RANK_GAP),
    'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  };
  // `fromElk` reads every position in the root's frame, so these are not the caller's to change.
  const forced = { 'elk.json.shapeCoords': 'ROOT', 'elk.json.edgeCoords': 'ROOT' };
  const options: Record<string, string> = { ...derived, ...shortIds(opts.elkOptions ?? {}, [...Object.keys(derived), ...Object.keys(forced), ROUTING]), ...forced };
  // A spline's bend points are Bézier control points, off the curve, and a route here is read as a polyline through them.
  if (options[ROUTING]?.toUpperCase() === 'SPLINES') {
    throw new Error('diagram-elk: `elk.edgeRouting: SPLINES` is not supported; routes are read as polylines');
  }
  return options;
}

/** `options` with each id naming one of `known` written as that id, so it replaces the option this sets rather than
 *  sitting beside it, where ELK and `toElk` would each pick a different one. ELK takes an option by its full
 *  `org.eclipse.elk.` id or any dotted suffix of it (`elk.direction`, `direction`). */
function shortIds(options: Readonly<Record<string, string>>, known: readonly string[]): Record<string, string> {
  const idOf = (key: string): string => {
    const short = key.replace(/^org\.eclipse\.elk\./, 'elk.');
    if (short.startsWith('elk.')) return short;
    const named = known.filter((d) => `org.eclipse.${d}`.endsWith(`.${key}`));
    return named.length === 1 ? named[0]! : key;
  };
  return Object.fromEntries(Object.entries(options).map(([k, v]) => [idOf(k), v]));
}

let bundled: Promise<ElkRunner> | undefined;

/** elkjs's bundled build, imported the first time a layout needs it. A failed import or construction is not kept, so
 *  the next layout tries again: a chunk that failed to load while offline loads once the network is back. */
function defaultElk(): Promise<ElkRunner> {
  bundled ??= import('elkjs/lib/elk.bundled.js')
    .then(({ default: ELKConstructor }): ElkRunner => new ELKConstructor())
    .catch((error: unknown) => {
      bundled = undefined;
      throw error;
    });
  return bundled;
}

/** Lay `graph` out with ELK: where each participant goes, each edge's route
 *  and the port at either end, each label's place, and each cluster's box.
 *  A node with a `margin` is laid out as its footprint, as `planOf` lays it.
 *  Rejects a graph naming two of its participants and clusters by one id. */
export async function elkPlan(graph: Graph, opts: ElkLayoutOptions = {}): Promise<ElkPlan> {
  // `plannerPlan` hands back the plan it was given with only its moves replaced, so the rest of the ElkPlan survives.
  return (await plannerPlan({ plan: (laid) => elkPlanOf(laid, graph, opts) }, graph)) as ElkPlan;
}

/** {@link elkPlan} over `laid`, `graph` with each node at its footprint. */
async function elkPlanOf(laid: Graph, graph: Graph, opts: ElkLayoutOptions): Promise<ElkPlan> {
  const { root, index } = toElk(laid, elkRootOptions(opts));
  const elk = opts.elk ?? (await defaultElk());
  const placement = fromElk(await elk.layout(root), index);
  return planFrom(laid, placement, opts, graph);
}

/** {@link elkPlan}'s moves alone. */
export async function elkLayout(graph: Graph, opts: ElkLayoutOptions = {}): Promise<LayoutResult> {
  return (await elkPlan(graph, opts)).moves;
}

/** {@link elkPlanner}'s answer: a `LayoutPlanner` whose plan is an {@link ElkPlan}. */
export interface ElkPlanner extends LayoutPlanner {
  plan(graph: Graph, opts?: LayoutOptions): Promise<ElkPlan>;
}

/** ELK as a `LayoutPlanner`, for a live run or `DiagramView.layout`: `opts`
 *  over whatever layout options the run passes. An option `opts` leaves
 *  undefined keeps the run's. */
export function elkPlanner(opts: ElkLayoutOptions = {}): ElkPlanner {
  const set = Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined));
  return { plan: (graph, layout) => elkPlan(graph, { ...layout, ...set }), ownsMargins: true };
}

function planFrom(graph: Graph, placed: ElkPlacement, opts: ElkLayoutOptions, real: Graph): ElkPlan {
  const pinned = pinnedSet(graph, opts);
  const tolerance = opts.tolerance ?? 1e-6;
  const d = anchorOffset(graph, placed.nodes, pinned);
  const shift = (p: Vec2): Vec2 => ({ x: p.x + d.x, y: p.y + d.y });
  // Where a node with a margin really is, inside the footprint ELK placed.
  const boxOf = (id: string): Bounds | undefined => {
    const node = real.node(id);
    const at = placed.nodes.get(id);
    if (node?.margin === undefined || at === undefined) return undefined;
    const to = shift(at);
    return { x: to.x + node.margin.left, y: to.y + node.margin.top, width: node.bounds.width, height: node.bounds.height };
  };

  const unheld = new Set<string>();
  for (const node of graph.nodes) {
    const at = placed.nodes.get(node.id);
    if (!pinned.has(node.id) || at === undefined) continue;
    const to = shift(at);
    if (Math.abs(to.x - node.bounds.x) > tolerance || Math.abs(to.y - node.bounds.y) > tolerance) unheld.add(node.id);
  }

  const clusters = new Map<string, Bounds>();
  for (const [id, box] of placed.clusters) clusters.set(id, { ...box, ...shift(box) });

  // ELK routed every edge to where it placed each end. A pin it could not hold stays put, and so does a cluster's box
  // around one, so an edge at either runs straight and takes no port from ELK's route, as `layered` leaves it.
  const displaced = new Set(unheld);
  for (const g of graph.clusters ?? []) if (g.members.some((m) => unheld.has(m))) displaced.add(g.id);

  const routes = new Map<string, Vec2[]>();
  const waypoints = new Map<string, Vec2[]>();
  const labels = new Map<string, Vec2>();
  const ports = new Map<string, LayoutPorts>();
  for (const edge of drawnEdges(graph)) {
    const elkRoute = placed.routes.get(edge.id);
    if (edge.authored || elkRoute === undefined || elkRoute.length < 2 || drawnBySelfLoop(edge)) continue;
    if (displaced.has(edge.from) || displaced.has(edge.to)) continue;
    const shifted = elkRoute.map(shift);
    const route = dedupe([
      ...pulledOnto(shifted[0]!, shifted[1]!, boxOf(edge.from)),
      ...shifted.slice(1, -1),
      ...pulledOnto(shifted.at(-1)!, shifted.at(-2)!, boxOf(edge.to)).reverse(),
    ]);
    routes.set(edge.id, route);
    if (route.length > 2) waypoints.set(edge.id, route.slice(1, -1));
    const box = placed.labels.get(edge.id);
    if (box !== undefined) labels.set(edge.id, nearestOnRoute(route, shift({ x: box.x + box.width / 2, y: box.y + box.height / 2 })));
    const named = endPorts(graph, edge, route, placed, shift, boxOf);
    if (named.from !== undefined || named.to !== undefined) ports.set(edge.id, named);
  }

  return {
    moves: movesFrom(graph, placed.nodes, pinned, tolerance),
    waypoints,
    labels,
    ports,
    clusters,
    routes,
    unheld,
  };
}

/** Whether the diagram draws `edge` by its own self-loop rule, which picks both sides itself: an edge from a node to
 *  itself naming at most one port. ELK meets such a loop at two free points on one side, which would name the same
 *  port at both ends and draw the loop as a notch there. */
function drawnBySelfLoop(edge: DrawnEdge): boolean {
  return edge.from === edge.to && (edge.fromPort === undefined || edge.toPort === undefined);
}

/** The port an edge leaves and arrives by: the one it names, or else the
 *  declared port nearest where ELK met the node, among those on the face it
 *  met when there are any. Nearest overall can sit on another face of a wide
 *  box, and the wire then runs across the box to reach it. A cluster end has
 *  none. */
function endPorts(
  graph: Graph,
  edge: DrawnEdge,
  route: readonly Vec2[],
  placed: ElkPlacement,
  shift: (p: Vec2) => Vec2,
  boxOf: (id: string) => Bounds | undefined,
): LayoutPorts {
  const nearest = (id: string, point: Vec2): string | undefined => {
    const node = graph.node(id);
    const at = placed.nodes.get(id);
    if (node === undefined || at === undefined) return undefined;
    // A footprint's faces are not the node's: a port on the box's bottom can sit nearer the footprint's top.
    const box = boxOf(id) ?? { ...shift(at), width: node.bounds.width, height: node.bounds.height };
    const ports = portPoints(node, shift(at));
    const met = faceOf(box, point);
    const onFace = ports.filter((p) => faceOf(box, p.point) === met);
    let best: string | undefined;
    let bestDist = Infinity;
    for (const port of onFace.length > 0 ? onFace : ports) {
      const dist = Math.hypot(port.point.x - point.x, port.point.y - point.y);
      if (dist < bestDist) [best, bestDist] = [port.id, dist];
    }
    return best;
  };
  const from = edge.fromPort ?? nearest(edge.from, route[0]!);
  const to = edge.toPort ?? nearest(edge.to, route.at(-1)!);
  return { ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) };
}

/** A route's `end` carried onto `box`, as the points from the box back to `end`: ELK ends a route at a node's
 *  footprint, which a margin keeps clear of the box. A straight last leg runs on along its line; an axis-aligned one
 *  that would miss the box jogs across the margin to the box's nearest edge, and any other ends with a leg to the box. */
function pulledOnto(end: Vec2, next: Vec2, box: Bounds | undefined): Vec2[] {
  if (box === undefined) return [end];
  const clamp = (v: number, lo: number, size: number) => Math.min(Math.max(v, lo), lo + size);
  const onBox = { x: clamp(end.x, box.x, box.width), y: clamp(end.y, box.y, box.height) };
  if (end.x === next.x) return onBox.x === end.x ? [onBox] : [onBox, { x: onBox.x, y: end.y }, end];
  if (end.y === next.y) return onBox.y === end.y ? [onBox] : [onBox, { x: end.x, y: onBox.y }, end];
  const hit = entryOnto(next, end, box);
  return hit !== undefined ? [hit] : [onBox, end];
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

/** The side of `box` nearest `p`. */
function faceOf(box: Bounds, p: Vec2): 'top' | 'right' | 'bottom' | 'left' {
  const sides = [
    ['top', Math.abs(p.y - box.y)],
    ['right', Math.abs(p.x - box.x - box.width)],
    ['bottom', Math.abs(p.y - box.y - box.height)],
    ['left', Math.abs(p.x - box.x)],
  ] as const;
  return sides.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

function nearestOnRoute(route: readonly Vec2[], probe: Vec2): Vec2 {
  let best = route[0]!;
  let bestDist = Infinity;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const hit = nearestOnSegment(probe.x, probe.y, a.x, a.y, b.x, b.y);
    if (hit.distance < bestDist) [best, bestDist] = [{ x: hit.x, y: hit.y }, hit.distance];
  }
  return best;
}
