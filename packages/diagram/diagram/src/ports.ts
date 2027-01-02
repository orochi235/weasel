/**
 * Where a node's ports are, on the diagram's plane (`LayoutFrame`): world
 * coordinates, unless the host says otherwise.
 *
 * A port is placed in the node's unturned box and carried through its paint
 * frame. The box comes from the frame rather than from `pose.width`
 * and friends, so a node whose pose is a path, an ellipse or anything else a
 * consumer wired is connectable on the same terms as a rect.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { transformPoint, type Affine } from '@weasel-js/geom';
import { frameFor, paintedFrameOf, type FrameOptions } from './layoutFrame';
import { outlineContextOf } from './outlineContext';
import { outlineRings, paintedBoundsOf, rayHit } from './onOutline';
import { portsAt } from './recordedLayout';
import { diagramNodeOf, type DiagramNodeLike, type DiagramNodeReader } from './trait';
import type { Port, PortAnchor, PortSpec } from './types';

/** The eight anchors almost everything wants, named the way a compass is. */
export const COMPASS = {
  nw: { u: 0, v: 0 },
  n: { u: 0.5, v: 0 },
  ne: { u: 1, v: 0 },
  e: { u: 1, v: 0.5 },
  se: { u: 1, v: 1 },
  s: { u: 0.5, v: 1 },
  sw: { u: 0, v: 1 },
  w: { u: 0, v: 0.5 },
} as const satisfies Record<string, PortAnchor>;

/**
 * What a node carrying no `ports` gets: the four edge midpoints of its own
 * bounds. Every node has bounds, so every node is connectable without saying
 * anything.
 */
export const DEFAULT_PORTS: readonly PortSpec[] = Object.freeze([
  { id: 'n', at: COMPASS.n },
  { id: 'e', at: COMPASS.e },
  { id: 's', at: COMPASS.s },
  { id: 'w', at: COMPASS.w },
]);

/** How ports are resolved against a node: its box and rotation on the plane
 *  (`frame`, else the pose descriptor's), and its trait. */
export interface PortsOptions<TPose> extends FrameOptions<TPose> {
  /** How the `DiagramNode` trait is read off a node. */
  read?: DiagramNodeReader;
}

/**
 * The direction the anchor implies: away from the center of the bounds.
 *
 * `(2u-1, 2v-1)` is the anchor in a box that runs -1..1, which is exactly that
 * direction — an edge midpoint gets the axis-aligned normal, a corner gets the
 * diagonal. It is deliberately not scaled by the node's aspect: this is a
 * heading a router leaves along, not a point on the outline. A port at the
 * dead center has no direction, and says so.
 */
function normalOf(at: PortAnchor): Vec2 | null {
  const x = at.u * 2 - 1;
  const y = at.v * 2 - 1;
  const len = Math.hypot(x, y);
  if (len === 0) return null;
  return { x: x / len, y: y / len };
}

/**
 * Every port on `node`, resolved against `pose`.
 *
 * Pass the pose the node is **painted** at — `effectivePose(scene, node)` —
 * not `node.pose`. A port that answers from the document pose while the node
 * is mid-drag puts an edge somewhere the user can see the node is not.
 */
export function portsOf<TPose>(
  node: DiagramNodeLike,
  pose: TPose,
  opts: PortsOptions<TPose> = {},
): Port[] {
  const placer = placerOf(node, pose, opts);
  return placer === null ? [] : placer.specs.map((spec) => placer.place(spec, spec.at, spec.normal));
}

/** One named port, or `undefined` when the node has no such port. */
export function portOf<TPose>(
  node: DiagramNodeLike,
  pose: TPose,
  portId: string,
  opts: PortsOptions<TPose> = {},
): Port | undefined {
  return portsOf(node, pose, opts).find((p) => p.id === portId);
}

/** One named port at each place it may sit: at `at` first, then at each of
 *  its `sites`. Empty when the node has no such port. */
export function portSitesOf<TPose>(
  node: DiagramNodeLike,
  pose: TPose,
  portId: string,
  opts: PortsOptions<TPose> = {},
): Port[] {
  const placer = placerOf(node, pose, opts);
  const spec = placer?.specs.find((s) => s.id === portId);
  if (placer === null || spec === undefined) return [];
  return [placer.place(spec, spec.at, spec.normal), ...(spec.sites ?? []).map((at) => placer.place(spec, at, at.normal))];
}

/** What picking among ports reads of one: where it is, and which way it faces. */
export type PlacedPort = Pick<Port, 'point' | 'normal'>;

/** Resolves an endpoint's named site or falls back to the facing port. */
export function resolvePort<P extends PlacedPort>(
  name: string | undefined, toward: Vec2, sites: (name: string) => readonly P[], all: () => readonly P[],
): P | undefined {
  return (name === undefined ? undefined : siteToward(sites(name), toward)) ?? facing(all(), toward);
}

/** Which of one port's places, as `portSitesOf` lists them, an edge whose next
 *  point is `toward` meets it at: the one facing `toward` most directly. A
 *  place counts only when it faces `toward` at all; with none that does, the
 *  port sits at `at`, as a self-loop's does. */
export function siteToward<P extends PlacedPort>(sites: readonly P[], toward: Vec2): P | undefined {
  const ahead = sites.filter((p) => p.normal !== null && p.normal.x * (toward.x - p.point.x) + p.normal.y * (toward.y - p.point.y) > 0);
  return ahead.length > 0 ? facing(ahead, toward) : sites[0];
}

/** The port pointing at `toward` most directly, tie-broken toward the closer. */
export function facing<P extends PlacedPort>(ports: readonly P[], toward: Vec2): P | undefined {
  let best: P | undefined;
  let bestDistance = Infinity;
  let bestAim = -Infinity;
  const candidates = ports.map((port) => {
    const dx = toward.x - port.point.x;
    const dy = toward.y - port.point.y;
    const distance = Math.hypot(dx, dy);
    const aim = port.normal === null ? 0 : (port.normal.x * dx + port.normal.y * dy) / (distance || 1);
    bestAim = Math.max(bestAim, aim);
    return { port, aim, distance };
  });
  for (const { port, aim, distance } of candidates) {
    if (bestAim - aim <= 1e-9 && distance < bestDistance) {
      best = port;
      bestDistance = distance;
    }
  }
  return best;
}

/** `normal` carried through `map` by its inverse transpose, so it stays square to a skewed edge. Written out because
 *  core's `normalToWorld` is only on its main entry, which `@weasel-js/diagram/layout` must not reach. */
function paintedNormal([a, b, c, d]: Affine, normal: Vec2): Vec2 | null {
  const side = Math.sign(a * d - b * c) || 1;
  const n = { x: (d * normal.x - b * normal.y) * side, y: (a * normal.y - c * normal.x) * side };
  const length = Math.hypot(n.x, n.y);
  return length === 0 ? null : { x: n.x / length || 0, y: n.y / length || 0 };
}

/** A node's port specs, and how to put one at an anchor in world coordinates. */
function placerOf<TPose>(
  node: DiagramNodeLike,
  pose: TPose,
  opts: PortsOptions<TPose>,
): { specs: readonly PortSpec[]; place: (spec: PortSpec, at: PortAnchor, normal: Vec2 | null | undefined) => Port } | null {
  const trait = diagramNodeOf(node, opts.read);
  if (trait === null) return null;
  const frame = frameFor(opts);
  const bounds = frame.box(pose);
  const map = paintedFrameOf(frame, pose);
  // A port is anchored in the bounds so it survives a resize, but it has to
  // *sit* on the shape: a parallelogram's west anchor is in the gap beside its
  // leaning edge, and an edge ending there ends in empty space. Flattened once
  // per call, not once per port.
  const poly = trait.outline === undefined || bounds.width <= 0 || bounds.height <= 0
    ? null
    : outlineRings(trait.outline, bounds, outlineContextOf(trait));
  // A figure over a label strip is painted in part of the bounds: its ports go on what is painted.
  const painted = poly === null ? bounds : paintedBoundsOf(poly, bounds);
  const from = { x: painted.x + painted.width / 2, y: painted.y + painted.height / 2 };

  const castOut = (at: PortAnchor): Vec2 => {
    const anchored = { x: painted.x + at.u * painted.width, y: painted.y + at.v * painted.height };
    return (poly === null ? null : rayHit(poly, from, anchored)) ?? anchored;
  };

  // Cast from past the far side, so the last crossing is the outline's own edge on the port's side even
  // where the shape does not reach the middle. A row beside the shape, in a label strip, keeps its port at the bounds.
  const castAcross = (at: PortAnchor): Vec2 => {
    const edge = { x: bounds.x + at.u * bounds.width, y: bounds.y + at.v * bounds.height };
    const far = { x: at.u < 0.5 ? edge.x + 2 * bounds.width : edge.x - 2 * bounds.width, y: edge.y };
    return (poly === null ? null : rayHit(poly, far, edge)) ?? edge;
  };

  const place = (spec: PortSpec, at: PortAnchor, given: Vec2 | null | undefined): Port => {
    const flat = spec.row !== undefined && at === spec.at ? castAcross(at) : castOut(at);
    const normal = given === undefined ? normalOf(at) : given;
    if (map === null) {
      return { id: spec.id, nodeId: node.id, point: flat, normal, ...extrasOf(spec) };
    }
    const [x, y] = transformPoint(map, flat.x, flat.y);
    return {
      id: spec.id,
      nodeId: node.id,
      point: { x, y },
      normal: normal === null ? null : paintedNormal(map, normal),
      ...extrasOf(spec),
    };
  };
  return { specs: portsAt(trait, trait.ports ?? DEFAULT_PORTS, bounds), place };
}

/** Spread rather than assigned, so a port with no type has no `type` key at
 *  all — `exactOptionalPropertyTypes` rejects an explicit `undefined`. */
function extrasOf(spec: PortSpec): { type?: string; label?: string } {
  return {
    ...(spec.type === undefined ? {} : { type: spec.type }),
    ...(spec.label === undefined ? {} : { label: spec.label }),
  };
}
