/**
 * `DiagramView`'s two-way sync with the data it was built from: new specs are
 * reconciled into the scene, and what a drag or a layout run changed is
 * reported back, so a consumer keeping the diagram as data can store it.
 * `diagramLayoutOf` reads the same report off a `diagramScene` build.
 */
import { isBodyOrRegion, isDiagramBody } from './bodyNode';
import { reconcileSpecs, type PoseComposition, type RectPose, type Scene } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { specWorldPoses } from './specWorld';
import { worldWith } from './worldWith';
import type { Point as Vec2 } from '@weasel-js/geom';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { diagramContainerOf } from './containers/trait';
import { diagramEdgeOf, layoutOwnsPort, layoutOwnsRoute, samePoints, type DiagramEdge, type EdgeEnd } from './edgeTrait';
import type { DiagramSceneData, DiagramSpec } from './dataTypes';
import type { LayoutPorts } from './layout';
import { readRegions, regionChanges, type ContainerEdit, type RegionStanding } from './regionSync';
import { isPinned } from './trait';

export type { ContainerEdit };

/** Where a moved node now stands. `parent` is present when a drop changed
 *  the region it is in: that container's or lane's id, or `null` for the top
 *  level. The host moves the id from one `members` list to the other. */
export interface NodeMove { id: string; x: number; y: number; parent?: string | null }

/** An edge whose route or ports changed: a layout run rewrote them, or a move carried its waypoints with both its
 *  ends. `id` is the edge's scene id, `edgeIdOf` of its data edge; `ports` names the ends layout owns. Store `ports`
 *  as the data edge's `routedPorts`, never as `fromPort` and `toPort`, which would rename the edge.
 *
 *  Without `authored`, the route is layout's: `waypoints` is empty when the run took a route away and left the edge
 *  straight. Store it as `routed`, which stays layout's, and clear `waypoints`, which would win. With `authored`, the
 *  waypoints are the author's, carried by a move: store them as `waypoints` and clear `routed`.
 *  `applyDiagramEdit` does both. */
export interface EdgeRoute {
  id: string;
  waypoints: readonly Vec2[];
  ports: LayoutPorts;
  /** Set when the waypoints are the author's, not layout's. */
  authored?: true;
}

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

interface Route { waypoints: readonly Vec2[]; ports: LayoutPorts; authored?: true }

interface Standing {
  nodes: Map<string, { x: number; y: number; parent: string | null }>;
  routes: Map<string, Route>;
  regions: RegionStanding;
}

const NONE: readonly Vec2[] = [];

/** The port layout owns at `end`, if it named one. */
const laidPort = (end: EdgeEnd) => (end.port !== undefined && layoutOwnsPort(end) ? end.port : undefined);

function portsOf(from: EdgeEnd, to: EdgeEnd): LayoutPorts {
  const f = laidPort(from);
  const t = laidPort(to);
  return { ...(f !== undefined ? { from: f } : {}), ...(t !== undefined ? { to: t } : {}) };
}

const samePorts = (a: LayoutPorts, b: LayoutPorts) => a.from === b.from && a.to === b.to;

/** `edge`'s route as reported: its waypoints, the ports layout owns, and whose the waypoints are. */
const routeOf = (edge: DiagramEdge): Route => ({
  waypoints: edge.waypoints ?? NONE,
  ports: portsOf(edge.from, edge.to),
  ...(layoutOwnsRoute(edge) ? {} : { authored: true as const }),
});

function readScene(scene: DiagramScene): Standing {
  const nodes = new Map<string, { x: number; y: number; parent: string | null }>();
  const routes = new Map<string, Route>();
  // Where each stands in world, which is what the data says.
  const at = worldWith(scene as never);
  for (const n of scene.renderOrderNodes()) {
    if (isDiagramBody(n)) {
      const { x, y } = at(n.id) as RectPose;
      nodes.set(n.id, { x, y, parent: n.parent });
      continue;
    }
    if (diagramContainerOf(n) !== null) continue;
    const edge = diagramEdgeOf(n);
    if (edge !== null) routes.set(n.id, routeOf(edge));
  }
  return { nodes, routes, regions: readRegions(scene as never) };
}

/** What layout placed in a `diagramScene` build, in the shapes `DiagramView`
 *  reports: every node not pinned, where it stands, every edge whose route
 *  or ports layout wrote, and the box of every container and pool not pinned
 *  whose box is its own rather than fitted. Store them the way `onMove` and
 *  `onEditContainer` say and the next build leaves them where they are.
 *  An edge whose ports layout named but whose waypoints are the author's is
 *  reported with them, marked `authored`, so storing it keeps them.
 *
 *  Places are in world. Specs do not record the composition they were built under, so pass the one
 *  `diagramScene` was given, as `opts.composition`; the default is its default, `RIGID_POSE_COMPOSITION`. */
export function diagramLayoutOf(
  specs: readonly DiagramSpec[],
  opts: DiagramLayoutOfOptions = {},
): { moves: NodeMove[]; routes: EdgeRoute[]; containers: ContainerEdit[] } {
  const moves: NodeMove[] = [];
  const routes: EdgeRoute[] = [];
  const containers: ContainerEdit[] = [];
  const world = specWorldPoses(specs, opts.composition);
  for (const s of specs) {
    const id = s.id;
    if (id === undefined) continue;
    if (isBodyOrRegion(s)) {
      const region = diagramContainerOf(s);
      const pinned = isPinned({ id, kind: s.kind, data: s.data });
      const { x, y, width, height } = world.get(id)!;
      if (region !== null) {
        if (!pinned && region.role !== 'lane' && region.fitted !== true) {
          containers.push({ kind: 'box', id, box: { x, y, width, height } });
        }
      } else if (!pinned) moves.push({ id, x, y });
      continue;
    }
    const edge = diagramEdgeOf(s);
    if (edge === null) continue;
    const route = routeOf(edge);
    const laid = edge.laidOut !== undefined && route.waypoints.length > 0 && route.authored === undefined;
    if (laid || route.ports.from !== undefined || route.ports.to !== undefined) {
      routes.push(route.authored ? { id, ...route } : { id, waypoints: laid ? route.waypoints : NONE, ports: route.ports });
    }
  }
  return { moves, routes, containers };
}

/** Options for {@link diagramLayoutOf}. */
export interface DiagramLayoutOfOptions {
  /** The composition `diagramScene` built the specs under (`DiagramSceneOptions.composition`). Default
   *  `RIGID_POSE_COMPOSITION`, as there. */
  composition?: PoseComposition<RectPose>;
}

interface Changes { moves: NodeMove[]; routes: EdgeRoute[]; containers: ContainerEdit[] }

function changes(was: Standing, now: Standing): Changes {
  const moves: NodeMove[] = [];
  for (const [id, { x, y, parent }] of now.nodes) {
    const before = was.nodes.get(id);
    if (before === undefined) continue;
    const reparented = before.parent !== parent;
    if (before.x !== x || before.y !== y || reparented) moves.push({ id, x, y, ...(reparented ? { parent } : {}) });
  }
  const routes: EdgeRoute[] = [];
  for (const [id, after] of now.routes) {
    const before = was.routes.get(id);
    if (before === undefined) continue;
    const moved = before.waypoints !== after.waypoints && !samePoints(before.waypoints, after.waypoints);
    if (moved || !samePorts(before.ports, after.ports)) routes.push({ id, ...after });
  }
  return { moves, routes, containers: regionChanges(was.regions, now.regions) };
}

/** The callbacks {@link useSceneSync} reports to. */
export interface SceneSyncReports {
  onMove?: ((moves: readonly NodeMove[], routes: readonly EdgeRoute[]) => void) | undefined;
  onEditContainer?: ((edit: ContainerEdit) => void) | undefined;
}

/** Reconcile `specs` into `scene` as they change, and report every move and
 *  route change that did not come from a reconcile to `onMove`, and every
 *  region change to `onEditContainer`. */
export function useSceneSync(scene: DiagramScene, specs: readonly DiagramSpec[], reports: SceneSyncReports): void {
  const reportsRef = useLatest(reports);
  const syncing = useRef(false);
  const applied = useRef(specs);
  useEffect(() => {
    let known = readScene(scene);
    return scene.subscribe(() => {
      const now = readScene(scene);
      const found = syncing.current ? null : changes(known, now);
      known = now;
      if (found === null) return;
      if (found.moves.length > 0 || found.routes.length > 0) reportsRef.current.onMove?.(found.moves, found.routes);
      for (const edit of found.containers) reportsRef.current.onEditContainer?.(edit);
    });
  }, [scene, reportsRef]);
  // Before paint, and before a layout effect declared after this one, so an overlay is placed against the scene its specs make.
  useLayoutEffect(() => {
    if (applied.current === specs) return;
    syncing.current = true;
    try {
      reconcileSpecs(scene, applied.current as DiagramSpec[], specs as DiagramSpec[]);
    } finally {
      syncing.current = false;
    }
    applied.current = specs;
  }, [scene, specs]);
}
