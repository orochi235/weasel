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
  boxAround,
  DEFAULT_NODE_GAP,
  DEFAULT_RANK_GAP,
  pinnedSet,
  plannerPlan,
  movesFrom,
  siteToward,
  endAims,
  type Bounds,
  type Graph,
  type LayoutDirection,
  type LayoutOptions,
  type LayoutPlan,
  type LayoutPlanner,
  type LayoutPorts,
  type GraphNode,
  type LayoutResult,
  type Port,
} from '@weasel-js/diagram/layout';
import { nearestOnSegment } from '@weasel-js/geom';
import type { ELK } from 'elkjs/lib/elk-api.js';
import { fromElk, type ElkPlacement } from './fromElk';
import { settledRoute, type Room, type RouteEnd } from './elkEnds';
import { drawnEdges, hasSites, portPlaces, portSites, toElk, type DrawnEdge, type EndSites } from './toElk';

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
  /** Each routed edge end to end, keyed by the edge as drawn: ELK's route
   *  with each end brought onto the port in `ports`, at the box `moves`
   *  leaves the node at, or the box a cluster derives around its members
   *  there, so it is the line the applied plan draws.
   *  `waypoints` is the same route without its two ends. */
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

/** {@link elkPlan} over `laid`, `graph` with each node at its footprint. An edge end at a port with `sites` takes the
 *  place facing where its route goes, which ELK cannot choose among: a first run routes it to the node, and a second
 *  fixes it at the place that run picks. A graph with no such end runs once. */
async function elkPlanOf(laid: Graph, graph: Graph, opts: ElkLayoutOptions): Promise<ElkPlan> {
  const options = elkRootOptions(opts);
  const elk = opts.elk ?? (await defaultElk());
  const run = async (sites?: ReadonlyMap<string, EndSites>) => {
    const { root, index } = toElk(laid, options, sites);
    return fromElk(await elk.layout(root), index);
  };
  let placement = await run();
  const sites = sitesFacing(laid, placement);
  if (sites.size > 0) placement = await run(sites);
  return planFrom(laid, placement, opts, graph, roomOf(options));
}

/** For each edge end at a port with `sites`, the place the diagram's rule picks for the route `placed` gives it: facing
 *  its next point, or the first point past it some place faces, since a route ELK took to the node itself can leave
 *  square to a face no place is on. */
function sitesFacing(graph: Graph, placed: ElkPlacement): Map<string, EndSites> {
  const out = new Map<string, EndSites>();
  for (const edge of drawnEdges(graph)) {
    const route = placed.routes.get(edge.id);
    if (route === undefined || route.length < 2) continue;
    const pick = (id: string, port: string | undefined, onward: readonly Vec2[]): number | undefined => {
      const node = graph.node(id);
      const at = placed.nodes.get(id);
      if (node === undefined || at === undefined || port === undefined || !hasSites(node, port)) return undefined;
      const sites = portSites(node, at, port);
      const faced = (p: Vec2) => sites.some((s) => s.normal !== null && s.normal.x * (p.x - s.point.x) + s.normal.y * (p.y - s.point.y) > 0);
      return sites.indexOf(siteToward(sites, onward.find(faced) ?? onward[0]!)!);
    };
    const from = pick(edge.from, edge.fromPort, route.slice(1));
    const to = pick(edge.to, edge.toPort, route.slice(0, -1).reverse());
    if (from !== undefined || to !== undefined) out.set(edge.id, { ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) });
  }
  return out;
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

function planFrom(graph: Graph, placed: ElkPlacement, opts: ElkLayoutOptions, real: Graph, room: Room): ElkPlan {
  const pinned = pinnedSet(graph, opts);
  const d = anchorOffset(graph, placed.nodes, pinned);
  const shift = (p: Vec2): Vec2 => ({ x: p.x + d.x, y: p.y + d.y });
  const moves = movesFrom(graph, placed.nodes, pinned, opts.tolerance ?? 1e-6);
  const unheld = unheldPins(graph, placed, pinned, shift);

  const clusters = new Map<string, Bounds>();
  for (const [id, box] of placed.clusters) clusters.set(id, { ...box, ...shift(box) });

  // ELK routed every edge to where it placed each end. A pin it could not hold stays put, and so does a cluster's box
  // around one, so an edge at either runs straight and takes no port from ELK's route, as `layered` leaves it.
  const displaced = new Set(unheld);
  for (const g of graph.clusters ?? []) if (g.members.some((m) => unheld.has(m))) displaced.add(g.id);

  const boxOf = drawnBoxes(graph, real, moves);
  const shapeOf = drawnShapes(real, boxOf);
  const endAt = drawnEnds(shapeOf);
  const obstacles = graph.nodes.flatMap((n) => boxOf(n.id) ?? []);
  const ruleAt = endRules(shapeOf);
  const routes = new Map<string, Vec2[]>();
  const waypoints = new Map<string, Vec2[]>();
  const labels = new Map<string, Vec2>();
  const ports = new Map<string, LayoutPorts>();
  for (const edge of drawnEdges(graph)) {
    const elkRoute = placed.routes.get(edge.id);
    if (edge.authored || elkRoute === undefined || elkRoute.length < 2 || drawnBySelfLoop(edge)) continue;
    if (displaced.has(edge.from) || displaced.has(edge.to)) continue;
    const settled = settledRoute(elkRoute.map(shift), endAt(edge.from, edge.fromPort), endAt(edge.to, edge.toPort), room, obstacles);
    const route = aimedAsDrawn(settled.route, ruleAt(edge.from, settled.from), ruleAt(edge.to, settled.to));
    routes.set(edge.id, route);
    if (route.length > 2) waypoints.set(edge.id, route.slice(1, -1));
    const box = placed.labels.get(edge.id);
    if (box !== undefined) labels.set(edge.id, nearestOnRoute(route, shift({ x: box.x + box.width / 2, y: box.y + box.height / 2 })));
    const named = { ...(settled.from !== undefined ? { from: settled.from } : {}), ...(settled.to !== undefined ? { to: settled.to } : {}) };
    if (named.from !== undefined || named.to !== undefined) ports.set(edge.id, named);
  }

  return { moves, waypoints, labels, ports, clusters, routes, unheld };
}

/** Pinned nodes ELK put anywhere but where they are. */
function unheldPins(graph: Graph, placed: ElkPlacement, pinned: ReadonlySet<string>, shift: (p: Vec2) => Vec2): Set<string> {
  const unheld = new Set<string>();
  for (const node of graph.nodes) {
    const at = placed.nodes.get(node.id);
    if (!pinned.has(node.id) || at === undefined) continue;
    const to = shift(at);
    if (Math.abs(to.x - node.bounds.x) > 1e-6 || Math.abs(to.y - node.bounds.y) > 1e-6) unheld.add(node.id);
  }
  return unheld;
}

/** Each node's own box as the applied plan draws it: where `moves` leaves it, inside the footprint `graph` lays out. */
function drawnBoxes(graph: Graph, real: Graph, moves: LayoutResult): (id: string) => Bounds | undefined {
  return (id) => {
    const node = real.node(id);
    const laid = graph.node(id);
    if (node === undefined || laid === undefined) return undefined;
    const at = moves.get(id) ?? laid.bounds;
    const m = node.margin;
    const topLeft = m === undefined ? { x: at.x, y: at.y } : { x: at.x + m.left, y: at.y + m.top };
    return { ...topLeft, width: node.bounds.width, height: node.bounds.height };
  };
}

/** What an edge end is drawn to once the plan is applied: a node's own box, or a cluster's as the diagram derives it
 *  from its members (the union of each direct member's footprint, nested clusters' derived boxes among them, around
 *  which `boxAround` takes the cluster's inset and `minWidth`), each with the ports it declares. */
function drawnShapes(real: Graph, nodeBox: (id: string) => Bounds | undefined): (id: string) => GraphNode | undefined {
  const clusters = new Map((real.clusters ?? []).map((g) => [g.id, g]));
  const derived = new Map<string, Bounds | undefined>();
  const clusterBox = (id: string): Bounds | undefined => {
    if (derived.has(id)) return derived.get(id);
    derived.set(id, undefined); // a cluster nested in itself derives nothing from itself
    const g = clusters.get(id)!;
    const boxes = [
      ...real.nodes.filter((n) => n.cluster === id).map((n) => footprintOf(nodeBox(n.id), n.margin)),
      ...(real.clusters ?? []).filter((c) => c.parent === id).map((c) => clusterBox(c.id)),
    ].filter((b): b is Bounds => b !== undefined);
    const union = unionOf(boxes);
    const box = union === undefined ? undefined : boxAround(union, g);
    derived.set(id, box);
    return box;
  };
  return (id) => {
    const node = real.node(id);
    if (node !== undefined) {
      const box = nodeBox(id);
      return box === undefined ? undefined : { ...node, bounds: box };
    }
    const g = clusters.get(id);
    const box = g === undefined ? undefined : clusterBox(id);
    if (g === undefined || box === undefined) return undefined;
    return {
      id, bounds: box, pinned: false, ...(g.ports !== undefined ? { ports: g.ports } : {}),
      ...(g.outline !== undefined ? { outline: g.outline } : {}), ...(g.labeled !== undefined ? { labeled: g.labeled } : {}),
    };
  };
}

function footprintOf(box: Bounds | undefined, m: GraphNode['margin']): Bounds | undefined {
  if (box === undefined || m === undefined) return box;
  return { x: box.x - m.left, y: box.y - m.top, width: box.width + m.left + m.right, height: box.height + m.top + m.bottom };
}

function unionOf(boxes: readonly Bounds[]): Bounds | undefined {
  if (boxes.length === 0) return undefined;
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.width));
  const y1 = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Each end as the applied plan draws it: its box, and the ports there it may take, the one an edge names or else every
 *  place of every port. */
function drawnEnds(shapeOf: (id: string) => GraphNode | undefined): (id: string, port: string | undefined) => RouteEnd | undefined {
  return (id, port) => {
    const shape = shapeOf(id);
    if (shape === undefined) return undefined;
    const ports = port === undefined ? portPlaces(shape, shape.bounds) : portSites(shape, shape.bounds, port);
    return { box: shape.bounds, ports };
  };
}

/** How the diagram resolves one end of an applied edge: the places of the port the plan names there, and the center of
 *  the end's box, which the other end aims at while the edge has no waypoints. */
interface EndRule {
  sites: readonly Port[];
  center: Vec2;
}

function endRules(shapeOf: (id: string) => GraphNode | undefined): (id: string, port: string | undefined) => EndRule | undefined {
  return (id, port) => {
    const shape = shapeOf(id);
    if (shape === undefined || port === undefined) return undefined;
    const box = shape.bounds;
    return { sites: portSites(shape, box, port), center: { x: box.x + box.width / 2, y: box.y + box.height / 2 } };
  };
}

/** `route`, held to the places its ends took when the applied plan draws it. The diagram puts an end at the place of
 *  its port facing where the end aims (`endAims`): the nearest waypoint, or with none the other end's center, which a
 *  straight route's ends need not face. There a waypoint on the route's own line, between its ends, makes each aim
 *  along it, keeping the line ELK routed clear. Anything else is the route as it is. */
function aimedAsDrawn(route: Vec2[], from: EndRule | undefined, to: EndRule | undefined): Vec2[] {
  if (from === undefined || to === undefined) return route;
  const drawnAsRouted = (r: readonly Vec2[]) => {
    const aims = endAims(from.center, to.center, r.slice(1, -1));
    return near(siteToward(from.sites, aims.from)?.point, r[0]!) && near(siteToward(to.sites, aims.to)?.point, r.at(-1)!);
  };
  if (route.length !== 2 || drawnAsRouted(route)) return route;
  const [a, b] = route as [Vec2, Vec2];
  const held = [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b];
  return drawnAsRouted(held) ? held : route;
}

const near = (p: Vec2 | undefined, q: Vec2) => p !== undefined && Math.abs(p.x - q.x) <= 1e-6 && Math.abs(p.y - q.y) <= 1e-6;

/** How far a route end keeps off each face of its box: a quarter of the gap on that side, the rank gap across the
 *  ranks and the node gap along them, as the ELK options laying it out give them. */
function roomOf(options: Readonly<Record<string, string>>): Room {
  const gap = (key: string, fallback: number) => {
    const value = Object.hasOwn(options, key) ? Number(options[key]) : Number.NaN;
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  const node = gap('elk.spacing.nodeNode', DEFAULT_NODE_GAP) / 4;
  const rank = gap('elk.layered.spacing.nodeNodeBetweenLayers', DEFAULT_RANK_GAP) / 4;
  const direction = options['elk.direction']?.toUpperCase();
  return direction === 'RIGHT' || direction === 'LEFT'
    ? { left: rank, right: rank, top: node, bottom: node }
    : { top: rank, bottom: rank, left: node, right: node };
}

/** Whether the diagram draws `edge` by its own self-loop rule, which picks both sides itself: an edge from a node to
 *  itself naming at most one port. ELK meets such a loop at two free points on one side, which would name the same
 *  port at both ends and draw the loop as a notch there. */
function drawnBySelfLoop(edge: DrawnEdge): boolean {
  return edge.from === edge.to && (edge.fromPort === undefined || edge.toPort === undefined);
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
