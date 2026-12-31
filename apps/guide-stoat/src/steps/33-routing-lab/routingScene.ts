import { asNodeId, createScene, type DerivedDep, type RectPose, type Scene } from '@weasel-js/core';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';
import { route, type RouteSettings } from './route';

/** The key a link's two functions are registered under: what the trial's stored scene holds in place of them. */
export const ROUTE_KEY = 'routing:link';

// --8<-- [start:routing-data]
export type RoutingData =
  | { role: 'box'; fill: Fill; stroke: Stroke }
  /** A link holds the settings it is routed with, so a change of settings is a write to the link. */
  | { role: 'link'; stroke: Stroke; route: RouteSettings };
export type RoutingScene = Scene<RoutingData, 'main', RectPose>;
type End = DerivedDep<RectPose> | undefined;

export const LINK_INK = '#f0b44c';
const LINK_STROKE: Stroke = { paint: { color: LINK_INK }, width: 3 };

/** The route a link's settings give between its two boxes, or `null` while a box is missing. */
function routeOf(link: { data: RoutingData }, [from, to]: readonly End[]) {
  if (!from || !to || link.data.role !== 'link') return null;
  return route(from.pose, to.pose, link.data.route);
}

/** A link's `derivePath`: the scene derives it again whenever a box it depends on moves, or its data changes. */
export function linkPath(link: { data: RoutingData }, ends: readonly End[]): Path | null {
  return routeOf(link, ends)?.path ?? null;
}

/** A link's `derivePose`: the box around its route. */
export function linkPose(link: { data: RoutingData }, ends: readonly End[]): RectPose | null {
  const found = routeOf(link, ends);
  if (!found) return null;
  const { x, y, width, height } = boundsOfPath(found.path);
  return { x, y, width, height };
}
// --8<-- [end:routing-data]

/** The scene's three boxes, in world units: the scene opens at its home view, where those are CSS pixels. */
export const SCENE_BOXES = {
  a: { x: 24, y: 24, width: 80, height: 48 },
  b: { x: 200, y: 110, width: 80, height: 48 },
  c: { x: 40, y: 220, width: 80, height: 48 },
};
const FILLS = { a: '#2d4a63', b: '#3d5a3a', c: '#5a3d4f' };
const LINE: Stroke = { paint: { color: '#8ab8e0' }, width: 2 };
/** Which box each link runs from and to. */
export const LINKS = [
  { id: asNodeId('a-b'), from: asNodeId('a'), to: asNodeId('b') },
  { id: asNodeId('b-c'), from: asNodeId('b'), to: asNodeId('c') },
];

/** A fresh scene: three boxes, and two links routed with `settings`. */
export function createRoutingScene(settings: RouteSettings): RoutingScene {
  const boxes = (['a', 'b', 'c'] as const).map((key) => ({
    id: asNodeId(key), kind: 'mark' as const, layer: 'main' as const, pose: SCENE_BOXES[key],
    data: { role: 'box' as const, fill: { paint: { color: FILLS[key] } }, stroke: LINE },
  }));
  const links = LINKS.map(({ id, from, to }) => ({
    id, kind: 'mark' as const, layer: 'main' as const, dependsOn: [from, to],
    derivePath: linkPath, derivePose: linkPose,
    // A stored pose is required, and nothing reads this one while `linkPose` answers.
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { role: 'link' as const, stroke: LINK_STROKE, route: settings },
  }));
  return createScene<RoutingData, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [...boxes, ...links],
    registry: { derivePath: { [ROUTE_KEY]: linkPath }, derivePose: { [ROUTE_KEY]: linkPose } },
  });
}

// --8<-- [start:route-links-with]
/** Writes `settings` onto every link in the scene, copies and locked links included, and the scene routes each again. */
export function routeLinksWith(scene: RoutingScene, settings: RouteSettings): void {
  // The settings are the trial's, so a lock on a link does not hold them.
  scene.unlocked(() => {
    for (const { id, data } of scene.renderOrderNodes()) {
      if (data.role === 'link') scene.update(id, { data: { ...data, route: settings } });
    }
  });
}
// --8<-- [end:route-links-with]
