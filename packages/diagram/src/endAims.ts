/** Where an edge's ends aim as they resolve, apart from the scene, so a layout can ask the rule an edge is drawn by. */
import type { Point as Vec2 } from '@weasel-js/geom';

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
