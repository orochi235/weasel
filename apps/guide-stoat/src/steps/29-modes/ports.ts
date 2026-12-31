import { nodeGates, rotatedRectCorners, worldPoseOf, type RectPose, type Scene, type SceneNode } from '@weasel-js/core';
import { ellipsePath } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { NodeId } from '@weasel-js/routing';
import { isConnector, type PathData } from './document';

type At = { x: number; y: number };

/** The example's scene as the port functions read it, whatever its layers are called. */
export type PortsScene<TLayer extends string = string> = Scene<PathData, TLayer, RectPose>;

/** A place a connector can start or end: the middle of one side of a shape's box. */
export interface Port {
  node: NodeId;
  at: At;
}

/** How near a port a press or a release has to land to take it, and how large a port is drawn, in world units. */
const REACH = 12;
const RADIUS = 5;
/** A port's fill and its edge. */
export const PORT_FILL = '#f59e0b';
const PORT_EDGE = '#78350f';

/** The shapes that offer ports: every shown node with a fill that is not a connector. A drawing with no fill, a
 *  group, or a node hidden by its own flag, a group's, or its layer's offers none. A locked shape still does: a
 *  connector does not edit the shape it joins. */
export function shapesOf<TLayer extends string>(
  scene: PortsScene<TLayer>,
): readonly SceneNode<PathData, TLayer, RectPose>[] {
  const gates = nodeGates(scene);
  return scene.renderOrderNodes().filter((node) => (
    node.data.fill != null && !isConnector(node) && !gates.hidden(node)
  ));
}

// --8<-- [start:ports-of]
/** Every port in the scene, from where each shape is drawn now: the middle of each side of its box, turned with
 *  it. No node holds a port. */
export function portsOf<TLayer extends string>(scene: PortsScene<TLayer>): Port[] {
  return shapesOf(scene).flatMap((node) => {
    const pose = worldPoseOf(scene, node.id);
    if (!pose) return [];
    const corners = rotatedRectCorners({ ...pose, rotation: pose.rotation ?? 0 });
    return corners.map((corner, i) => {
      const next = corners[(i + 1) % corners.length];
      return { node: node.id, at: { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 } };
    });
  });
}

/** The port nearest `at` and within reach of it, leaving out the ports of `except`'s node and any port lying on
 *  `except` itself, which would join it by a line of no length. */
export function portNear<TLayer extends string>(scene: PortsScene<TLayer>, at: At, except?: Port): Port | null {
  let found: Port | null = null;
  let reach = REACH;
  for (const port of portsOf(scene)) {
    const distance = Math.hypot(port.at.x - at.x, port.at.y - at.y);
    if (except && (port.node === except.node || coincide(port.at, except.at))) continue;
    if (distance > reach) continue;
    found = port;
    reach = distance;
  }
  return found;
}

function coincide(a: At, b: At): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;
}

/** A dot on every port, as draw commands in world coordinates: what connect mode's decoration painter returns. */
export function portCommands<TLayer extends string>(scene: PortsScene<TLayer>): DrawCommand[] {
  return portsOf(scene).map(({ at }): DrawCommand => ({
    kind: 'path',
    path: ellipsePath({ x: at.x - RADIUS, y: at.y - RADIUS, width: 2 * RADIUS, height: 2 * RADIUS }),
    fill: { paint: { color: PORT_FILL } },
    stroke: { paint: { color: PORT_EDGE }, width: { px: 1.5 } },
  }));
}
// --8<-- [end:ports-of]
