/**
 * What a connect may run from and land on: a port, or a participant's body.
 *
 * A body end names the shape and not a port, and
 * the edge resolves to whichever port faces the other end each time it is
 * routed (`resolveEnd`), so it follows the shape around as things move.
 */
import { targetTransformOf, worldToLocal, refusalOf, type DerivedDep, type DropVerdict, type OngoingOverlay } from '@weasel-js/core';
import { rotatePoint, type Vec2 } from '@weasel-js/core/math';
import { pathContainsPoint, rectContainsPoint, type PoseLinear, type Rect } from '@weasel-js/geom';
import { edgeRouter, endAims, resolveEnd, resolveRouter, type EdgeRouteOptions } from './edge';
import { centerOfBounds, frameFor } from './layoutFrame';
import { diagramEdgeOf, type DiagramEdge, type EdgeEnd } from './edgeTrait';
import { diagramClusterOf } from './clusterBox';
import { diagramLabelOf } from './labelTrait';
import { outlinePath } from './outline';
import { offersPorts, type ParticipantPose, type ParticipantSource } from './portAffordance';
import { portsOf, type PortsOptions } from './ports';
import { diagramNodeOf } from './trait';
import type { Port } from './types';

/** An end on a participant's body rather than on one of its ports. `point` is
 *  where the pointer was, in world coordinates. */
export interface BodyEnd {
  kind: 'body';
  nodeId: string;
  point: Vec2;
}

/** Either end of a connect. */
export type ConnectEnd = Port | BodyEnd;

/** Whether a connect end lands on a node's body rather than a port. */
export function isBodyEnd(end: ConnectEnd): end is BodyEnd {
  return (end as { kind?: unknown }).kind === 'body';
}

/** The edge end a connect end becomes: a body end names no port, so the edge resolves the facing one. */
export function edgeEndOf(end: ConnectEnd): EdgeEnd {
  return isBodyEnd(end) ? {} : { port: end.id };
}

/** A body under the pointer, and the participant it belongs to. */
export interface BodyHit<TPose> {
  end: BodyEnd;
  participant: ParticipantPose<TPose>;
}

/** The view a connect started in, which decides what layers it may reach. */
export type ConnectView = Parameters<typeof offersPorts>[1];

/**
 * The topmost participant whose body contains `at` and that `accepts` takes, or `null`: one it turns away
 * leaves the body under it reachable.
 *
 * Its outline when it declares one, else its bounds, both taken in the pose's
 * unrotated frame. Edges, edge labels and cluster boxes are not bodies, and nor
 * is anything the reader does not take as a participant or that `offersPorts`
 * turns away.
 */
export function bodyAt<TPose>(
  participants: ParticipantSource<TPose>,
  at: Vec2,
  opts: PortsOptions<TPose> & { view?: ConnectView; accepts?: (hit: BodyHit<TPose>) => boolean } = {},
): BodyHit<TPose> | null {
  const frame = frameFor(opts);
  let hit: BodyHit<TPose> | null = null;
  // Render order, so the last match is the one drawn on top.
  for (const participant of participants()) {
    const { node } = participant;
    if (!offersPorts(participant, opts.view)) continue;
    if (diagramEdgeOf(node) !== null || diagramLabelOf(node) !== null || diagramClusterOf(node) !== null) continue;
    const trait = diagramNodeOf(node, opts.read);
    if (trait === null || trait.cluster !== undefined) continue;
    const bounds = frame.box(participant.pose);
    if (bounds.width <= 0 || bounds.height <= 0) continue;
    const rotation = frame.rotation?.(participant.pose) ?? 0;
    const transform = (participant.pose as { transform?: PoseLinear } | null)?.transform;
    const local = worldToLocal(targetTransformOf({ ...bounds, rotation, transform }), at.x, at.y);
    if (local === null) continue;
    const inside = trait.outline === undefined
      ? rectContainsPoint(bounds, local.x, local.y)
      : pathContainsPoint(outlinePath(trait.outline, bounds), local.x, local.y);
    if (!inside) continue;
    const found: BodyHit<TPose> = { end: { kind: 'body', nodeId: node.id, point: { x: at.x, y: at.y } }, participant };
    if (opts.accepts === undefined || opts.accepts(found)) hit = found;
  }
  return hit;
}

/** A refused end's marks: its shape's box outlined refused, turned as the shape is, and the reason at the pointer. */
function refusalMarks(shape: { box: Rect; rotation: number } | null, at: Vec2, reason: string): OngoingOverlay[] {
  const out: OngoingOverlay[] = [];
  if (shape !== null) {
    const { box: { x, y, width, height }, rotation } = shape;
    const cx = x + width / 2, cy = y + height / 2;
    const corners = [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]
      .map((p) => (rotation === 0 ? p : rotatePoint(p.x, p.y, cx, cy, rotation)));
    out.push({ kind: 'polyline', points: [...corners, corners[0]!], role: 'refused' });
  }
  out.push({ kind: 'reason', at: { x: at.x, y: at.y }, text: reason });
  return out;
}

/** What {@link createTargets} needs from the connect action's options. */
/** How near the pointer must come to a port, in world units, before an edge end snaps to it, where the action
 *  names no `snapRadius`: drawing an edge and dragging one's end alike. */
export const DEFAULT_SNAP_RADIUS = 16;

export interface TargetOptions<TPose> extends PortsOptions<TPose> {
  participants: ParticipantSource<TPose>;
  /** Asked with the end that stays put first, and the candidate second. */
  canConnect: (fixed: ConnectEnd, candidate: ConnectEnd) => DropVerdict;
  showsPort?: (port: Port) => boolean;
  snapRadius: number;
  bodies: boolean;
  routers?: EdgeRouteOptions<TPose>['routers'];
  /** What the committed edge is routed with, so the preview draws what a release makes. Default these options'
   *  own `frame`, `read`, `routers` and `showsPort`. */
  route?: EdgeRouteOptions<TPose>;
}

/** What the pointer is over: an end a connect may land on, or one that
 *  refuses it with `refuse`, the reason. */
export interface Landing {
  end: ConnectEnd;
  refuse: string | null;
}

/** One resolver for what a connect lands on, and the port each end is drawn
 *  to, shared by the preview and the commit, with what it paints on the way. */
export function createTargets<TPose>(opts: TargetOptions<TPose>) {
  const resolver = createResolver(opts);
  const { landing, preview, shapeOf } = resolver;

  /**
   * What a connect paints with the pointer at `at`: the run `preview` routes,
   * as a connector, or over an end that refuses it, refused, with that end's
   * shape outlined refused and the reason at the pointer.
   */
  function overlays(
    edge: DiagramEdge,
    fixed: ConnectEnd,
    at: Vec2,
    view: ConnectView,
    moving: 'from' | 'to' = 'to',
  ): OngoingOverlay[] {
    const points = preview(edge, fixed, at, view, moving);
    const hit = landing(fixed, at, view);
    const run: OngoingOverlay[] = points.length < 2 ? [] : [{ kind: 'polyline', points, role: hit?.refuse != null ? 'refused' : 'connector' }];
    if (hit === null || hit.refuse === null) return run;
    return [...run, ...refusalMarks(shapeOf(hit.end.nodeId), at, hit.refuse)];
  }

  return { ...resolver, overlays };
}

function createResolver<TPose>(opts: TargetOptions<TPose>) {
  const frame = frameFor(opts);
  const portOpts: PortsOptions<TPose> = { frame, ...(opts.read ? { read: opts.read } : {}) };
  const routeOpts: EdgeRouteOptions<TPose> = opts.route ?? {
    ...portOpts,
    ...(opts.routers ? { routers: opts.routers } : {}),
    ...(opts.showsPort ? { showsPort: opts.showsPort } : {}),
  };
  const routeEdge = edgeRouter(routeOpts);

  /** The ports a connect may glue an end on `participant` to: those `showsPort` lets show. */
  function shownPorts(node: unknown, pose: TPose): Port[] {
    const all = portsOf(node as never, pose, portOpts);
    return opts.showsPort === undefined ? all : all.filter(opts.showsPort);
  }

  /** The topmost body under `at` a connect may start from or land on, or `null`. A body with no port to
   *  show is passed over, since an edge glued to it has nothing to route to, and so is one `accepts` turns
   *  away; either leaves the body under it reachable. */
  function bodyEndAt(at: Vec2, view: ConnectView, accepts?: (hit: BodyHit<TPose>) => boolean): BodyHit<TPose> | null {
    return bodyAt(opts.participants, at, {
      ...portOpts,
      view,
      accepts: (hit) => shownPorts(hit.participant.node, hit.participant.pose).length > 0 && (accepts === undefined || accepts(hit)),
    });
  }

  /** The nearest port in reach that `canConnect` does not silently turn away, or `null`. */
  function portTarget(from: ConnectEnd, at: Vec2, view: ConnectView): Landing | null {
    let best: Landing | null = null;
    let bestD2 = opts.snapRadius * opts.snapRadius;
    for (const participant of opts.participants()) {
      if (!offersPorts(participant, view)) continue;
      for (const port of portsOf(participant.node, participant.pose, portOpts)) {
        if (opts.showsPort !== undefined && !opts.showsPort(port)) continue;
        const d2 = (port.point.x - at.x) ** 2 + (port.point.y - at.y) ** 2;
        if (d2 > bestD2) continue;
        const verdict = opts.canConnect(from, port);
        if (verdict === false) continue;
        bestD2 = d2;
        best = { end: port, refuse: refusalOf(verdict) };
      }
    }
    return best;
  }

  /** What the pointer at `at` is over: a port in reach beats the body under it. */
  function landing(from: ConnectEnd, at: Vec2, view: ConnectView): Landing | null {
    const port = portTarget(from, at, view);
    if (port !== null || !opts.bodies) return port;
    // A body `canConnect` silently turns away is passed over, as a port is.
    const body = bodyEndAt(at, view, (hit) => opts.canConnect(from, hit.end) !== false);
    return body === null ? null : { end: body.end, refuse: refusalOf(opts.canConnect(from, body.end)) };
  }

  /** What a release at `at` lands on, or `null` where nothing may land. */
  function target(from: ConnectEnd, at: Vec2, view: ConnectView): ConnectEnd | null {
    const hit = landing(from, at, view);
    return hit === null || hit.refuse !== null ? null : hit.end;
  }

  function participantOf(nodeId: string): ParticipantPose<TPose> | undefined {
    for (const participant of opts.participants()) {
      if (participant.node.id === nodeId) return participant;
    }
    return undefined;
  }

  /** Resolve the same port and site the committed edge uses for this aim. */
  function portFor(end: ConnectEnd, toward: Vec2, participant: ParticipantPose<TPose> | undefined): Port | null {
    const body = isBodyEnd(end);
    const fallback = body ? null : end;
    if (participant === undefined) return fallback;
    const dep = { node: participant.node, pose: participant.pose } as unknown as DerivedDep<TPose>;
    const all = (d: DerivedDep<TPose>): Port[] => shownPorts(d.node, d.pose);
    return resolveEnd(body ? {} : { port: end.id }, dep, toward, portOpts, all) ?? fallback;
  }

  /**
   * The run `edge` would take with `fixed` at one end and its `moving` end
   * released at `at`. Over an end it may land on, that is the committed edge:
   * `edge` with the moving end replaced, routed as `edgeRouter` routes it over
   * the two participants, self-loops and all. Over nothing, the run goes to the
   * bare point, as a port with no facing a router aims straight at.
   */
  function preview(
    edge: DiagramEdge,
    fixed: ConnectEnd,
    at: Vec2,
    view: ConnectView,
    moving: 'from' | 'to' = 'to',
  ): readonly Vec2[] {
    const landed = landing(fixed, at, view)?.end ?? null;
    const fixedPart = participantOf(fixed.nodeId);
    const dep = (p: ParticipantPose<TPose>) => ({ node: p.node, pose: p.pose }) as unknown as DerivedDep<TPose>;
    if (landed !== null) {
      const landedPart = participantOf(landed.nodeId);
      if (fixedPart === undefined || landedPart === undefined) return [];
      const trait: DiagramEdge = { ...edge, [moving]: edgeEndOf(landed) };
      const deps = moving === 'to' ? [dep(fixedPart), dep(landedPart)] : [dep(landedPart), dep(fixedPart)];
      return routeEdge({ data: { diagram: trait } }, deps)?.points ?? [];
    }
    const waypoints = edge.waypoints ?? [];
    const fixedBox = fixedPart === undefined ? undefined : frame.box(fixedPart.pose);
    const fixedCenter = fixedBox === undefined ? fixed.point : centerOfBounds(fixedBox);
    const aims = moving === 'to' ? endAims(fixedCenter, at, waypoints) : endAims(at, fixedCenter, waypoints);
    const anchored = portFor(fixed, moving === 'to' ? aims.from : aims.to, fixedPart);
    if (anchored === null) return [];
    const free: Port = { id: '', nodeId: '', point: at, normal: null };
    const route = resolveRouter(edge, routeOpts.routers).router;
    return moving === 'to'
      ? route({ from: anchored, to: free, waypoints, fromBox: fixedBox })
      : route({ from: free, to: anchored, waypoints, toBox: fixedBox });
  }

  /** The box of `nodeId`'s participant on the plane, unrotated, and the turn about its center it is drawn at; or `null`. */
  function shapeOf(nodeId: string): { box: Rect; rotation: number } | null {
    const participant = participantOf(nodeId);
    return participant === undefined ? null
      : { box: frame.box(participant.pose), rotation: frame.rotation?.(participant.pose) ?? 0 };
  }

  return { target, landing, bodyEndAt, preview, shapeOf };
}

