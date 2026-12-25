/**
 * The edge half of a live layout: each route the run will rewrite, eased from
 * where it ran to where the run puts it, frame by frame, alongside the nodes,
 * and drawn through the ports the run will name for its ends.
 *
 * Nothing here writes the document. A frame's route is published as the edge's
 * path on the scene's override channel, drawn by the edge's own `derivePath`
 * through the frame's waypoints and the poses its ends are drawn at; the
 * routes themselves are written once, when the run arrives (`routeWrites`).
 */
import { useEffect, useMemo, useRef } from 'react';
import {
  derivedDepOf,
  type DerivedDep,
  type NodeId,
  type Path,
  type PoseOverride,
  type PoseSource,
  type Scene,
} from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { lerpPoint, maxOf, minOf } from '@weasel-js/geom';
import { diagramEdgeOf, layoutWritesRoute, type DiagramEdge } from './edgeTrait';
import type { Graph } from './graph';
import { AUTO_LAYOUT_FRAME, boxCenter, type LayoutFrame } from './layoutFrame';
import { routeWrites, type LayoutRoutes } from './routeWrites';

/** One route on its way from where it ran to where layout puts it. */
export interface RouteEasing {
  id: string;
  /** Point `k` of the route eases from `from[k]` to `to[k]`. Where the two
   *  routes hold different numbers of waypoints, each holds every waypoint of
   *  its own route and a point along it wherever the other has one, so no bend
   *  is cut on the way. */
  from: readonly Vec2[];
  /** As long as `from`, or `null` for a route layout takes away: it eases
   *  onto the straight line between its ends' centers where each frame draws
   *  them, and arrives with no waypoints at all. */
  to: readonly Vec2[] | null;
  /** The waypoints the last frame draws, the route's own, as the document will
   *  hold them: `to` less the points added to match `from`. Absent, `to`. */
  arrive?: readonly Vec2[];
  /** The edge's ends as the run will write them, ports and all. */
  ends: Pick<DiagramEdge, 'from' | 'to'>;
}

/** The point `s` of the way along the polyline through `points`, 0 to 1. */
function along(points: readonly Vec2[], s: number): Vec2 {
  if (points.length === 1) return points[0]!;
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
  const total = lengths.reduce((a, b) => a + b, 0);
  let left = s * total;
  for (const [i, len] of lengths.entries()) {
    if (left <= len || i === lengths.length - 1) return lerpPoint(points[i]!, points[i + 1]!, len === 0 ? 0 : Math.min(left / len, 1));
    left -= len;
  }
  return points[points.length - 1]!;
}

/** `count` points spread evenly along the straight line from `start` to
 *  `end`, its ends left off. */
const straightRun = (count: number, start: Vec2, end: Vec2): Vec2[] =>
  Array.from({ length: count }, (_, k) => lerpPoint(start, end, (k + 1) / (count + 1)));

/** How far along the polyline through `points` each of them is, 0 to 1. A single point is halfway; a run of no
 *  length spreads its points evenly. */
function fractionsOf(points: readonly Vec2[]): number[] {
  if (points.length === 1) return [0.5];
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total === 0) return points.map((_, k) => k / (points.length - 1));
  let run = 0;
  return [0, ...lengths.map((len) => (run += len) / total)];
}

/** Fractions closer than this are one place on both routes. */
const SAME_PLACE = 1e-9;

/**
 * `was` and `next` as two lists of one length, paired point for point, that keep every point of each: each route's
 * own vertices, and a point along it at every fraction where the other route has one of its own. Lists of one length
 * pair as they are; a list of none is the straight line from `start` to `end`.
 */
export function pairRoutes(was: readonly Vec2[], next: readonly Vec2[], start: Vec2, end: Vec2): [Vec2[], Vec2[]] {
  if (was.length === next.length) return [[...was], [...next]];
  if (was.length === 0) return [straightRun(next.length, start, end), [...next]];
  if (next.length === 0) return [[...was], straightRun(was.length, start, end)];
  const [fw, fn] = [fractionsOf(was), fractionsOf(next)];
  const from: Vec2[] = [];
  const to: Vec2[] = [];
  let [i, j] = [0, 0];
  while (i < was.length || j < next.length) {
    const a = i < was.length ? fw[i]! : Infinity;
    const b = j < next.length ? fn[j]! : Infinity;
    if (Math.abs(a - b) <= SAME_PLACE) {
      from.push(was[i++]!);
      to.push(next[j++]!);
    } else if (a < b) {
      from.push(was[i++]!);
      to.push(along(next, a));
    } else {
      from.push(along(was, b));
      to.push(next[j++]!);
    }
  }
  return [from, to];
}

/**
 * The routes a run eases: every edge `routes` lays out that the run will
 * rewrite, whether its route or the ports its ends name. A route gaining
 * waypoints starts on the straight line between its ends' centers; one losing
 * them ends there.
 */
export function routeEasings<TPose>(
  scene: Scene<unknown, string, TPose>,
  graph: Graph,
  routes: LayoutRoutes,
): RouteEasing[] {
  const centerOf = (id: string): Vec2 | null => {
    const ids = graph.node(id) !== undefined ? [id] : graph.clusters?.find((g) => g.id === id)?.members ?? [];
    const boxes = ids.flatMap((m) => graph.node(m)?.bounds ?? []);
    if (boxes.length === 0) return null;
    const x0 = minOf(boxes, (b) => b.x);
    const y0 = minOf(boxes, (b) => b.y);
    const x1 = maxOf(boxes, (b) => b.x + b.width);
    const y1 = maxOf(boxes, (b) => b.y + b.height);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  };
  const writes = routeWrites(scene as never, routes);
  const out: RouteEasing[] = [];
  for (const id of routes.edges) {
    const node = scene.get(id as NodeId);
    const edge = node === undefined ? null : diagramEdgeOf(node);
    const written = writes.get(id);
    if (node === undefined || edge === null || written === undefined) continue;
    const next = diagramEdgeOf({ data: written });
    if (next === null) continue;
    const ends = { from: next.from, to: next.to };
    const was = edge.waypoints ?? [];
    if (!layoutWritesRoute(edge)) {
      out.push({ id, from: was, to: was, ends });
      continue;
    }
    const after = routes.waypoints.get(id) ?? [];
    if (after.length === 0) {
      out.push({ id, from: was, to: null, ends });
      continue;
    }
    const deps = Array.isArray(node.dependsOn) ? node.dependsOn : [];
    const [a, b] = deps.length === 2 ? [centerOf(deps[0]!), centerOf(deps[1]!)] : [null, null];
    if (a === null || b === null) continue;
    const [from, to] = pairRoutes(was, after, a, b);
    out.push({ id, from, to, ...(to.length !== after.length ? { arrive: after } : {}), ends });
  }
  return out;
}

/**
 * Each eased route's path `u` of the way there, drawn by the edge's own
 * `derivePath` with its ends where `poseOf` puts them. `poseOf` answers stored
 * poses, each in its parent's frame, as the scene's override channel does. A
 * node `poseOf` does not place is drawn where the scene shows it, unless it
 * derives its pose — a cluster's box — when it is derived afresh from where
 * this frame puts what it depends on. Each end is read as core reads it for
 * the edge: rebased into the edge's frame, its ancestors where this frame puts
 * them, so the last frame draws the path the commit will. An edge that derives
 * no path, or is missing an end, is left out.
 */
export function easedPaths<TPose>(
  scene: Scene<unknown, string, TPose>,
  easings: readonly RouteEasing[],
  u: number,
  poseOf: (id: string) => TPose | undefined,
  frame: LayoutFrame<TPose> = AUTO_LAYOUT_FRAME as LayoutFrame<TPose>,
): Map<string, Path> {
  const view = frameView(scene, poseOf);
  const centerOf = (dep: DerivedDep<TPose>): Vec2 => boxCenter(frame, dep.pose);
  const out = new Map<string, Path>();
  for (const { id, from, to, arrive, ends } of easings) {
    const node = scene.get(id as NodeId);
    if (node?.derivePath === undefined || !Array.isArray(node.dependsOn)) continue;
    const deps = node.dependsOn.map((dep) => derivedDepOf(view, dep as NodeId, node));
    // An edge missing an end has no route to draw.
    if (deps.some((dep) => dep === undefined)) continue;
    const target = to ?? (u >= 1 ? [] : straightRun(from.length, centerOf(deps[0]!), centerOf(deps[1]!)));
    const waypoints = u >= 1 ? [...(to === null ? [] : arrive ?? to)] : from.map((p, k) => lerpPoint(p, target[k]!, u));
    const data = node.data as { diagram: object };
    const diagram = { ...data.diagram, ...ends, waypoints };
    const path = node.derivePath({ ...node, data: { ...data, diagram } } as never, deps);
    if (path !== null) out.set(id, path);
  }
  return out;
}

/** The scene as this frame draws it: each node `poseOf` places at that pose, laid over whatever the scene's override
 *  channel shows, and every other read the scene's own. Read through `derivedDepOf`, a derived node is derived from
 *  where this frame puts what it depends on, and a dependency is rebased into its reader's frame. */
function frameView<TPose>(scene: Scene<unknown, string, TPose>, poseOf: (id: string) => TPose | undefined): PoseSource<TPose> {
  const source = scene as unknown as PoseSource<TPose>;
  return {
    overrides: {
      read: (id) => {
        const shown = source.overrides.read(id);
        const pose = poseOf(id as string);
        return pose === undefined ? shown : { ...shown, pose };
      },
    },
    get: (id) => source.get(id),
    childrenOf: (id) => source.childrenOf(id),
    ...(source.composition ? { composition: source.composition } : {}),
  };
}

/** A claim on some edges' paths in the override channel. */
export interface PathHold {
  /** Show these paths, and stop showing any other this hold showed. */
  show(paths: ReadonlyMap<string, Path>): void;
  /** Stop showing every path this hold shows, revealing whatever other
   *  writers' overrides lie under each. */
  drop(): void;
}

/** A {@link PathHold} on `scene`'s override channel. Its writes are published
 *  with the next `commit` of the channel, which the run's own pose frame makes. */
export function pathHold<TPose>(scene: Scene<unknown, string, TPose>): PathHold {
  const held = new Map<string, PoseOverride<TPose>>();
  const release = (id: string, entry: PoseOverride<TPose>) => {
    held.delete(id);
    scene.overrides.clear(id as NodeId, entry);
  };
  return {
    show(paths) {
      for (const [id, entry] of held) if (!paths.has(id)) release(id, entry);
      for (const [id, path] of paths) {
        const entry = held.get(id);
        if (entry !== undefined && scene.overrides.has(id as NodeId, entry)) {
          entry.path = path;
          continue;
        }
        const fresh: PoseOverride<TPose> = { path };
        held.set(id, fresh);
        scene.overrides.set(id as NodeId, fresh);
      }
    },
    drop() {
      for (const [id, entry] of held) release(id, entry);
    },
  };
}

/** The routes a live run eases, and where it shows them. Stable for the life
 *  of the component, and drops what it shows when the component unmounts. */
export interface EasedRoutes<TPose> {
  /** The routes the run now eases; any shown before stop showing. */
  set(easings: readonly RouteEasing[]): void;
  /** Show each route `u` of the way there, its ends where `poseOf` puts
   *  them; `null` shows none. `frame` reads the poses' boxes. */
  show(
    scene: Scene<unknown, string, TPose>,
    u: number | null,
    poseOf: (id: string) => TPose | undefined,
    frame?: LayoutFrame<TPose>,
  ): void;
  /** Stop showing them. */
  drop(): void;
}

export function useEasedRoutes<TPose>(): EasedRoutes<TPose> {
  const easings = useRef<readonly RouteEasing[]>([]);
  const held = useRef<{ scene: Scene<unknown, string, TPose>; hold: PathHold } | null>(null);
  const routes = useMemo<EasedRoutes<TPose>>(() => ({
    set(next) {
      held.current?.hold.drop();
      easings.current = next;
    },
    show(scene, u, poseOf, frame) {
      if (u === null) held.current?.hold.drop();
      if (u === null || easings.current.length === 0) return;
      if (held.current?.scene !== scene) {
        held.current?.hold.drop();
        held.current = { scene, hold: pathHold(scene) };
      }
      held.current.hold.show(easedPaths(scene, easings.current, u, poseOf, frame));
    },
    drop() {
      held.current?.hold.drop();
    },
  }), []);
  useEffect(() => () => routes.drop(), [routes]);
  return routes;
}
