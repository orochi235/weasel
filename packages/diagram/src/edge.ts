/**
 * `DiagramEdge` — a connection between two participants.
 *
 * An edge is an ordinary leaf scene node with `dependsOn: [from, to]` and a
 * `derivePath` that runs a **router**. Being a scene node rather than a
 * plugin-owned render layer buys selection, hit-testing, hover, styling,
 * z-order, SVG export, undo, and copy/paste. The cost is that an edge costs
 * what a node costs — right for tens to hundreds of edges, wrong for a
 * 10k-edge force graph.
 *
 * **Author-dragged waypoints are data on the edge and the router routes
 * through them**, so a moved endpoint still re-routes.
 *
 * Arrowheads are not here. They are stroke markers, the same
 * `markerStart` / `markerEnd` any other stroke carries.
 */
import {
  PathBuilder,
  polylineFromPoints,
  type DerivedDep,
  type Path,
  type SceneRegistry,
  type Vec2,
} from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import { ANCHOR_DERIVE_POSE, DIAGRAM_ANCHOR, DIAGRAM_CLUSTER, CLUSTER_DERIVE_POSE } from './clusterBox';
import { DIAGRAM_CLUSTER_UPGRADE, upgradeClusterNames } from './clusterUpgrade';
import { CONTAINER_LAYOUTS } from './containers/layouts';
import { DIAGRAM_LABEL, LABEL_DERIVE_POSE } from './label';
import { DIAGRAM_MARK, MARK_DERIVE_POSE } from './marks';
import { centerOfBounds, frameFor } from './layoutFrame';
import { DIAGRAM_OFF_PAGE_TAG, OFF_PAGE_TAG_DERIVE_POSE } from './offPage/tag';
import { facing, portSitesOf, portsOf, siteToward, type PortsOptions } from './ports';
import { selfLoop } from './selfLoop';
import { diagramEdgeOf, type EdgeEnd } from './edgeTrait';
import { withHops } from './hops/draw';
import { ROUTERS, straight, type Router } from './routers';
import type { Port } from './types';

export { avoid, bezier, bezierFor, orthogonal, ROUTERS, straight, VEC2_COMPONENTS } from './routers';
export type { PointComponents, RouteRequest, Router } from './routers';

/**
 * The port an end resolves to: the one it named, at whichever of its places
 * faces `toward` most directly, else the port facing `toward` most directly.
 *
 * "Facing" rather than "nearest": a port on the far side of a wide node can be
 * closer in a straight line than the one pointing at the target.
 */
export function resolveEnd<TPose>(
  end: EdgeEnd,
  dep: DerivedDep<TPose>,
  toward: Vec2,
  opts: PortsOptions<TPose>,
  allPorts: (d: DerivedDep<TPose>) => Port[],
): Port | undefined {
  if (end.port !== undefined) {
    const site = siteToward(portSitesOf(dep.node as never, dep.pose, end.port, opts), toward);
    if (site !== undefined) return site;
  }
  return facing(allPorts(dep), toward);
}

/**
 * Where each end of an edge aims as it resolves: the nearest bend of its
 * stored route, else its nearest authored waypoint, else the other end's
 * center. Centers are stable while both ends resolve; aiming at the other
 * *port* would be circular.
 */
export function endAims(
  fromCenter: Vec2,
  toCenter: Vec2,
  waypoints: readonly Vec2[],
  route: readonly Vec2[] = [],
): { from: Vec2; to: Vec2 } {
  return {
    from: route[0] ?? waypoints[0] ?? toCenter,
    to: route[route.length - 1] ?? waypoints[waypoints.length - 1] ?? fromCenter,
  };
}

/** The router an edge is drawn with: the one it names, else `routers`' own `straight`, else the shipped one. */
export function routerOf(edge: { router?: string }, routers: Readonly<Record<string, Router>> = ROUTERS): Router {
  return resolveRouter(edge, routers).router;
}

/** The effective key and router after accounting for the registry and fallback, as {@link routerOf} picks them. */
export function resolveRouter(edge: { router?: string }, routers: Readonly<Record<string, Router>> = ROUTERS) {
  const key = edge.router;
  const router = key === undefined ? undefined : getOwn(routers, key);
  return router === undefined ? { key: 'straight', router: getOwn(routers, 'straight') ?? straight } : { key: key!, router };
}

/** Options for {@link edgeDerivePath}. */
export interface EdgeRouteOptions<TPose> extends PortsOptions<TPose> {
  /** Routers by key. Defaults to {@link ROUTERS}. */
  routers?: Readonly<Record<string, Router>>;
  /** How far outside its node a self-edge naming at most one port turns, in
   *  world units. Defaults to half the node's shorter side. */
  selfLoopStandoff?: number;
  /** Which ports an end that names none may resolve to, self-loops included: the connect action's and port
   *  affordance's option of the same name, so an edge glued to a body is drawn to a port that is shown. A port an
   *  end names is kept whatever this says. Default: all of them. */
  showsPort?: (port: Port) => boolean;
}

/**
 * A `derivePath` that routes an edge between its two dependencies.
 *
 * An edge from a node to itself that names at most one port leaves and
 * returns by the sides {@link selfLoop} picks, and where the author set no waypoints the
 * router is handed that rule's point outside the node as one.
 *
 * An edge carrying `hops` bows over each one that still lies on its route.
 *
 * Returns `null` — nothing to draw — when the node is not an edge, when either
 * dependency is gone, or when an endpoint offers no ports at all.
 */
export function edgeDerivePath<TPose>(
  opts: EdgeRouteOptions<TPose> = {},
): (node: { data: unknown }, deps: readonly (DerivedDep<TPose> | undefined)[]) => Path | null {
  const routeOf = edgeRouter(opts);
  const derive = (node: { data: unknown }, deps: readonly (DerivedDep<TPose> | undefined)[]): Path | null => {
    const route = routeOf(node, deps);
    if (route?.stubs !== undefined) return stubsPath(route.stubs);
    const points = route?.points;
    if (points === undefined || points.length < 2) return null;
    const hops = diagramEdgeOf(node)?.hops;
    return hops !== undefined && hops.length > 0 ? withHops(points, hops) : polylineFromPoints(points as { x: number; y: number }[]);
  };
  optionsByPath.set(derive, opts as EdgeRouteOptions<unknown>);
  return derive;
}

const optionsByPath = new WeakMap<object, EdgeRouteOptions<unknown>>();

/** The options a `derivePath` that {@link edgeDerivePath} made routes with; `null` for any other
 *  `derivePath`. */
export function edgeRouteOptionsOf<TPose>(derivePath: unknown): EdgeRouteOptions<TPose> | null {
  return typeof derivePath === 'function' ? (optionsByPath.get(derivePath) as EdgeRouteOptions<TPose> | undefined) ?? null : null;
}

/** An edge's route as {@link edgeDerivePath} draws it, before it becomes a
 *  path. `P` is the point type the router ran in; a plane `Vec2` here. */
export interface ResolvedRoute<P = Vec2> {
  /** The effective router and key, where the route was resolved by `edgeRouter`. */
  router?: Router<P>;
  routerKey?: string;
  /** The two ends, resolved. */
  from: Port<P>;
  to: Port<P>;
  /** What the router was handed between them: the author's waypoints, or a
   *  self-loop's turning point. */
  waypoints: readonly P[];
  /** The router's answer, `from.point` first and `to.point` last. With `stubs`, where no router
   *  runs, the ends and the `waypoints` between them. */
  points: readonly P[];
  /** Set while the edge is split across pages (`DiagramEdge.offPage`): the
   *  two runs drawn in place of `points`, one out of `from` to its tag's
   *  side and one from the other tag's side into `to`. */
  stubs?: readonly [readonly P[], readonly P[]];
}

/** A route from {@link edgeRouter}, with the router that drew it and the key it was found under. */
export interface RoutedEdge extends ResolvedRoute {
  routerKey: string;
  router: Router;
}

/** How far a split edge's stub runs out of its shape, in world units. */
export const OFF_PAGE_STUB = 24;

/** The stub end `port` leaves by: along its normal, else toward `toward`. */
function stubTip(port: Port, toward: Vec2): Vec2 {
  const n = port.normal ?? unit(toward.x - port.point.x, toward.y - port.point.y);
  return { x: port.point.x + n.x * OFF_PAGE_STUB, y: port.point.y + n.y * OFF_PAGE_STUB };
}

function unit(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  return len === 0 ? { x: 1, y: 0 } : { x: x / len, y: y / len };
}

function stubsPath(stubs: readonly (readonly Vec2[])[]): Path {
  const b = new PathBuilder();
  for (const run of stubs) {
    run.forEach((p, i) => {
      if (i === 0) b.moveTo(p.x, p.y);
      else b.lineTo(p.x, p.y);
    });
  }
  return b.build();
}

/** Routes an edge between its two dependencies the way {@link edgeDerivePath}
 *  does, answering the route itself; null where that draws nothing. */
export function edgeRouter<TPose>(
  opts: EdgeRouteOptions<TPose> = {},
): (node: { data: unknown }, deps: readonly (DerivedDep<TPose> | undefined)[]) => RoutedEdge | null {
  const frame = frameFor(opts);
  const portOpts: PortsOptions<TPose> = { frame, ...(opts.read ? { read: opts.read } : {}) };
  const { showsPort } = opts;
  const allPorts = (d: DerivedDep<TPose>): Port[] => {
    const all = portsOf(d.node as never, d.pose, portOpts);
    return showsPort === undefined ? all : all.filter(showsPort);
  };

  return (node, deps) => {
    const edge = diagramEdgeOf(node);
    if (edge === null) return null;
    const [fromDep, toDep] = deps;
    if (fromDep === undefined || toDep === undefined) return null;

    const fromBox = frame.box(fromDep.pose), toBox = frame.box(toDep.pose);
    const authored = edge.waypoints ?? [];
    const aims = endAims(centerOfBounds(fromBox), centerOfBounds(toBox), authored, edge.route);
    const named = edge.from.port !== undefined ? 'from' : edge.to.port !== undefined ? 'to' : null;
    const loop = fromDep.node.id === toDep.node.id && (edge.from.port === undefined || edge.to.port === undefined)
      ? selfLoop(allPorts(fromDep), opts.selfLoopStandoff ?? Math.min(fromBox.width, fromBox.height) / 2, named === null ? {} : {
        [named]: named === 'from'
          ? resolveEnd(edge.from, fromDep, aims.from, portOpts, allPorts)
          : resolveEnd(edge.to, toDep, aims.to, portOpts, allPorts),
      })
      : null;
    const from = loop?.from ?? resolveEnd(edge.from, fromDep, aims.from, portOpts, allPorts);
    const to = loop?.to ?? resolveEnd(edge.to, toDep, aims.to, portOpts, allPorts);
    if (from === undefined || to === undefined) return null;

    const waypoints = loop !== null && authored.length === 0 ? [loop.via] : authored;
    const { key: routerKey, router } = resolveRouter(edge, opts.routers);
    const resolved = { from, to, waypoints, routerKey, router };
    if (edge.offPage !== undefined) {
      const stubs = [[from.point, stubTip(from, to.point)], [stubTip(to, from.point), to.point]] as const;
      return { ...resolved, points: [from.point, ...waypoints, to.point], stubs };
    }
    return { ...resolved, points: router({ from, to, waypoints, route: edge.route, fromBox, toBox }) };
  };
}

type EdgeRouter<TPose> = ReturnType<typeof edgeRouter<TPose>>;

/**
 * Routes each edge the way its own `derivePath` draws it, by the options
 * {@link edgeDerivePath} made that path with; an edge with any other
 * `derivePath`, or none, routes by `defaults`. `combine` answers the options
 * for an edge whose path recorded some, by default those alone.
 */
export function drawnEdgeRouter<TPose>(
  defaults: EdgeRouteOptions<TPose> = {},
  combine: (recorded: EdgeRouteOptions<TPose>) => EdgeRouteOptions<TPose> = (recorded) => recorded,
): (node: { data: unknown; derivePath?: unknown }, deps: readonly (DerivedDep<TPose> | undefined)[]) => RoutedEdge | null {
  const byDefault = edgeRouter(defaults);
  const byOptions = new WeakMap<object, EdgeRouter<TPose>>();
  return (node, deps) => {
    const recorded = edgeRouteOptionsOf<TPose>(node.derivePath);
    if (recorded === null) return byDefault(node, deps);
    let route = byOptions.get(recorded);
    if (route === undefined) byOptions.set(recorded, (route = edgeRouter(combine(recorded))));
    return route(node, deps);
  };
}

/** Registry key for {@link EDGE_DERIVE_PATH}. */
export const DIAGRAM_EDGE = 'diagram:edge';

/** The default edge router, as one stable function reference so `toJSON` can
 *  find its key. A consumer wanting different options registers their own
 *  `edgeDerivePath(...)` under a key of their choosing. */
export const EDGE_DERIVE_PATH = edgeDerivePath<unknown>();

/** Merge this package's registry entries under a consumer's, so an edge
 *  round-trips through `toJSON` without the consumer wiring the key, and a
 *  save written under this package's older names still loads. */
export function withDiagramRegistry<TPose, TData = unknown, TLayer extends string = string>(
  registry: SceneRegistry<TPose, TData, TLayer> = {},
): SceneRegistry<TPose, TData, TLayer> {
  return {
    ...registry,
    derivePath: {
      [DIAGRAM_EDGE]: EDGE_DERIVE_PATH,
      ...registry.derivePath,
    },
    derivePose: {
      [DIAGRAM_LABEL]: LABEL_DERIVE_POSE as NonNullable<SceneRegistry<TPose, TData, TLayer>['derivePose']>[string],
      [DIAGRAM_CLUSTER]: CLUSTER_DERIVE_POSE as NonNullable<SceneRegistry<TPose, TData, TLayer>['derivePose']>[string],
      [DIAGRAM_ANCHOR]: ANCHOR_DERIVE_POSE as NonNullable<SceneRegistry<TPose, TData, TLayer>['derivePose']>[string],
      [DIAGRAM_OFF_PAGE_TAG]: OFF_PAGE_TAG_DERIVE_POSE as NonNullable<SceneRegistry<TPose, TData, TLayer>['derivePose']>[string],
      [DIAGRAM_MARK]: MARK_DERIVE_POSE as NonNullable<SceneRegistry<TPose, TData, TLayer>['derivePose']>[string],
      ...registry.derivePose,
    },
    layout: {
      ...(CONTAINER_LAYOUTS as unknown as NonNullable<SceneRegistry<TPose, TData, TLayer>['layout']>),
      ...registry.layout,
    },
    upgrades: { [DIAGRAM_CLUSTER_UPGRADE]: upgradeClusterNames, ...registry.upgrades },
  };
}
