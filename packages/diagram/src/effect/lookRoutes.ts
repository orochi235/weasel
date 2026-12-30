/** Routes a person drew under `rack` and `lanes`, which place every stage
 *  themselves: each holds only while its wire's ends are where they were
 *  drawn from. */
import { pointAlongPath, RIGID_POSE_COMPOSITION, worldPosesOf } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { getOwn } from '@weasel-js/registry';
import { diagramScene, edgeIdOf } from '../fromData';
import { type DiagramSpec } from '../dataTypes';
import { diagramEdgeOf } from '../edgeTrait';
import type { Rect } from '@weasel-js/geom';
import { placeLaneLabels } from './lanesRoutes';
import { specPath } from './specPath';
import type { EditorLook, EditorScene } from './editorMapping';
import type { EffectDoc, LookRoute, LookRoutes } from './types';

/** The looks whose routes `lookRoutes` keeps. */
export type RoutedLook = keyof LookRoutes;

const EPS = 1e-3;
const near = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) <= EPS && Math.abs(a.y - b.y) <= EPS;
const copy = (p: Vec2): Vec2 => ({ x: p.x, y: p.y });

/** `doc` with `routes` as its look routes, leaving out what is empty. */
function withLookRoutes(doc: EffectDoc, routes: LookRoutes): EffectDoc {
  const kept = Object.fromEntries(Object.entries(routes).filter(([, r]) => r !== undefined && Object.keys(r).length > 0));
  const { lookRoutes: _was, ...rest } = doc;
  return Object.keys(kept).length > 0 ? { ...rest, lookRoutes: kept } : rest;
}

/** Routes wire `wire` through `waypoints` under `look`, for as long as its
 *  ends stay at `ends`, its from end first. No waypoints gives the wire back
 *  to the look. */
export function setLookRoute(
  doc: EffectDoc, look: RoutedLook, wire: string, waypoints: readonly Vec2[], ends: readonly [Vec2, Vec2],
): EffectDoc {
  const { [wire]: _was, ...rest } = doc.lookRoutes?.[look] ?? {};
  const route: LookRoute = { waypoints: waypoints.map(copy), ends: [copy(ends[0]), copy(ends[1])] };
  return withLookRoutes(doc, { ...doc.lookRoutes, [look]: waypoints.length > 0 ? { ...rest, [wire]: route } : rest });
}

/** `doc` without the look routes of wires it no longer has, or of the
 *  `rewired` ones, whose ends now join other ports. */
export function pruneLookRoutes(doc: EffectDoc, rewired: Iterable<string> = []): EffectDoc {
  if (doc.lookRoutes === undefined) return doc;
  const gone = new Set(rewired);
  const ids = new Set(doc.pipeline.wires.flatMap((w) => (w.id === undefined || gone.has(w.id) ? [] : [w.id])));
  const keep = (r: Readonly<Record<string, LookRoute>> | undefined) =>
    r === undefined ? undefined : Object.fromEntries(Object.entries(r).filter(([id]) => ids.has(id)));
  return withLookRoutes(doc, { rack: keep(doc.lookRoutes.rack), lanes: keep(doc.lookRoutes.lanes) });
}

/** Where edge `edge` starts and ends as `specs` draw it, its from end first:
 *  the first and last points of the path its own `derivePath` gives it, so
 *  each end is at whichever of its port's sites the route leaves or arrives
 *  at, not the port's first. `undefined` when `specs` hold no such edge, or
 *  either end names no port. Asked of the look's own drawing, before any
 *  route a person drew, both when a route is drawn and when it is checked. */
export function wireEnds(specs: readonly DiagramSpec[], edge: string): [Vec2, Vec2] | undefined {
  const spec = specs.find((s) => s.id === edge);
  const trait = spec === undefined ? null : diagramEdgeOf(spec);
  if (spec === undefined || trait === null || trait.from.port === undefined || trait.to.port === undefined) return undefined;
  const world = worldPosesOf(specs, RIGID_POSE_COMPOSITION);
  const path = specPath(new Map(specs.map((s) => [s.id as string, s])), spec, (id) => world.get(id) as Rect | undefined);
  const start = path === null ? undefined : pointAlongPath(path, 0)?.point;
  const end = path === null ? undefined : pointAlongPath(path, 1)?.point;
  return start === undefined || end === undefined ? undefined : [copy(start), copy(end)];
}

/** `specs`, drawn from `built`, with each wire `doc` routed under `look`
 *  drawn through its waypoints where its ends (`wireEnds`, read from `specs`)
 *  are still where they were. An
 *  edge's own waypoints win over the route a look worked out (`routed`), as
 *  for any `DataEdge`; under `lanes`, every label the look placed is placed
 *  again for the routes and authored label placements now drawn. */
export function applyLookRoutes(
  specs: readonly DiagramSpec[], doc: EffectDoc, look: EditorLook, built: EditorScene,
): readonly DiagramSpec[] {
  const routes = look === 'nodeGraph' ? undefined : doc.lookRoutes?.[look];
  const authored = look === 'lanes' && built.data.edges.some(
    (e) => e.labelPlacement !== undefined && !(typeof e.labelPlacement.at === 'object' && 'laidOut' in e.labelPlacement.at && e.labelPlacement.at.laidOut),
  );
  if (routes === undefined && !authored) return specs;
  let held = false;
  const edges = built.data.edges.map((e) => {
    const id = edgeIdOf(e);
    const wire = built.wireOf(id);
    const route = wire === undefined || routes === undefined ? undefined : getOwn(routes, wire);
    const ends = route === undefined ? undefined : wireEnds(specs, id);
    if (route === undefined || ends === undefined || !near(ends[0], route.ends[0]) || !near(ends[1], route.ends[1])) return e;
    held = true;
    return { ...e, waypoints: route.waypoints };
  });
  if (!held && !authored) return specs;
  // Lanes placed its labels for the routes it worked out; a wire that now runs
  // elsewhere keeps none of those places, so they are found again on the
  // scene as it is drawn now.
  const data = { ...built.data, edges };
  if (look !== 'lanes') return diagramScene(data, built.scene);
  const restored = edges.map((edge) => {
    const label = built.withheldLabels?.get(edgeIdOf(edge));
    return label === undefined || edge.label !== undefined ? edge : { ...edge, label };
  });
  return diagramScene({ ...data, edges: placeLaneLabels({ ...data, edges: restored }, built.scene).edges }, built.scene);
}
