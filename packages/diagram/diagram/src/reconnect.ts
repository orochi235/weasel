/**
 * Reconnect — dragging a selected edge's end onto another port or shape.
 *
 * The edge-end handles (`createEdgeEndLayer`) claim the press; this action carries
 * the end. It lands where a connect from the edge's other end would land, by
 * the same resolver and the same `canConnect`, asked with the edge's from/to
 * order kept, so a reconnect can never make an edge a connect could not.
 */
import {
  composeWorldPose, followerHome, rebaseLocalPose, sceneViewPoseAdapter, type SurfaceContribution, type AnyScene,
} from '@weasel-js/core';
import type { Action, GestureBinding, InvocationCtx, NodeId, OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import {
  defaultCanConnect,
  edgeEndOf,
  createClaimPressAction,
  claimPressBindings,
  type ConnectActionOptions,
  type MovingEnd,
} from './connect';
import { createTargets, DEFAULT_SNAP_RADIUS, isBodyEnd, type ConnectEnd } from './connectTargets';
import type { EdgeRouteOptions } from './edge';
import {
  EDGE_END_AFFORDANCE_KIND,
  EDGE_END_LAYER_ID,
  createEdgeEnds,
  createEdgeEndLayer,
  edgeEndScratchOf,
  edgeEditEligibility,
  type EdgeEndAffordanceOptions,
  type EdgeEnds,
} from './edgeEndLayer';
import { diagramEdgeOf } from './edgeTrait';
import { offersPorts } from './portAffordance';
import { portOf } from './ports';

export { EDGE_END_LAYER_ID };

/** The action that drags an edge end onto a new port or body. */
export const RECONNECT_ACTION_ID = 'diagram.reconnect';
/** The action id that absorbs a press on an edge-end handle. */
export const GRAB_EDGE_END_ACTION_ID = 'diagram.grabEdgeEnd';

/** One end of one edge, moved onto `target`. */
export interface EndChange {
  edgeId: string;
  end: 'from' | 'to';
  target: ConnectEnd;
}

/** Options for {@link createReconnectAction}. `bodies` defaults to true: an end
 *  may be dropped on a shape's body. */
export interface ReconnectOptions<TPose> extends Omit<ConnectActionOptions<TPose>, 'commit' | 'startFrom'> {
  /** The selected edge ids whose ends show handles. */
  selected: () => readonly string[];
  /** Defaults to {@link commitReconnectToScene} against `deps.scene`. */
  commit?: (change: EndChange, ctx: InvocationCtx) => void;
}

/** Moves follower `id` onto the page the nodes it follows share, else into the
 *  page run (`followerHome`), keeping its world place, and then each follower
 *  of it, such as its label. */
function rehome(scene: AnyScene, id: string, seen = new Set<string>()): void {
  if (seen.has(id)) return;
  seen.add(id);
  const node = scene.get(id as never);
  const home = node === undefined ? null : followerHome(scene, node);
  if (node === undefined || home === null) return;
  if (home !== node.parent && !scene.isLocked(id as never)) {
    const adapter = sceneViewPoseAdapter(scene);
    const { compose, decompose } = scene.composition;
    const pose = rebaseLocalPose(adapter, composeWorldPose(adapter, id, compose), home, compose, decompose);
    // A home in a singular frame could not keep it where it draws, so it stays put.
    if (pose !== null) {
      scene.move(id as NodeId, home);
      scene.setPose(id as NodeId, pose);
    }
  }
  for (const other of scene.renderOrderNodes()) {
    if (Array.isArray(other.dependsOn) && other.dependsOn.includes(id as never)) rehome(scene, other.id, seen);
  }
}

/**
 * The default commit: rewrites the moved end in `data.diagram` — `{ port }`,
 * or `{}` for a body — and points the edge's `dependsOn` at the new node, as
 * one history entry. In a paged scene the edge, with its labels, moves onto
 * the page both its ends are now on, else into the page run, as a connect
 * places a new one.
 */
export function commitReconnectToScene(change: EndChange, ctx: InvocationCtx): void {
  const scene = ctx.deps.scene;
  if (scene === undefined) return;
  const node = scene.get(change.edgeId as never);
  const trait = node === undefined ? null : diagramEdgeOf(node);
  const deps = node?.dependsOn;
  if (node === undefined || trait === null || !Array.isArray(deps) || deps.length !== 2) return;
  const data = node.data as Record<string, unknown>;
  const nextDeps = [...deps];
  nextDeps[change.end === 'from' ? 0 : 1] = change.target.nodeId as never;
  scene.batch('Reconnect edge', () => {
    scene.update(node.id, {
      data: { ...data, diagram: { ...trait, [change.end]: edgeEndOf(change.target) } } as never,
    });
    scene.setDependsOn(node.id, nextDeps);
    rehome(scene as unknown as AnyScene, node.id);
  });
}

/** The end of `ends` that stays put while `moving` is dragged: its named
 *  port, else its body. */
function fixedEndOf<TPose>(ends: EdgeEnds<TPose>, moving: 'from' | 'to', opts: ReconnectOptions<TPose>): ConnectEnd {
  const side = moving === 'from' ? 'to' : 'from';
  const { node, pose } = ends[side];
  const named = ends.trait[side].port;
  const port = named === undefined ? undefined : portOf(node, pose, named, {
    ...(opts.poseDescriptor ? { poseDescriptor: opts.poseDescriptor } : {}),
    ...(opts.frame ? { frame: opts.frame } : {}),
    ...(opts.read ? { read: opts.read } : {}),
  });
  return port ?? { kind: 'body', nodeId: node.id, point: ends.points[side] };
}

/** Whether `target` is the end the edge already has. */
function sameEnd(ends: EdgeEnds<unknown>, moving: 'from' | 'to', target: ConnectEnd): boolean {
  if (ends[moving].node.id !== target.nodeId) return false;
  const named = ends.trait[moving].port;
  return isBodyEnd(target) ? named === undefined : named === target.id;
}

interface ReconnectScratch {
  edgeId: string;
  moving: 'from' | 'to';
  fixed: ConnectEnd;
  ends: EdgeEnds<unknown>;
  current: Vec2;
  open: boolean;
  /** The deps bag from `start`; later pump events carry an empty one. */
  deps: InvocationCtx['deps'];
}

/** The `diagram.reconnect` action: an ongoing drag carrying one edge end. */
export function createReconnectAction<TPose>(opts: ReconnectOptions<TPose>): Action {
  const { canConnect = defaultCanConnect, commit = commitReconnectToScene } = opts;
  const endsOf = createEdgeEnds(opts.participants, opts);
  const shared = { ...opts, snapRadius: opts.snapRadius ?? DEFAULT_SNAP_RADIUS, bodies: opts.bodies ?? true };
  // The resolver asks `canConnect(fixed, candidate)`; a moved `from` end
  // swaps them back so the policy sees the edge's own direction.
  const targetsFor = (moving: MovingEnd, route: EdgeRouteOptions<TPose>) => createTargets({
    ...shared,
    route,
    canConnect: moving.end === 'to'
      ? (fixed, candidate) => canConnect(fixed, candidate, moving)
      : (fixed, candidate) => canConnect(candidate, fixed, moving),
  });

  return {
    id: opts.id ?? RECONNECT_ACTION_ID,
    label: 'Reconnect',
    group: 'diagram',
    requires: ['scene', 'view'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const pressed = edgeEndScratchOf(ctx.drag?.affordance);
        const ends = pressed === null ? null : endsOf(pressed.edgeId);
        if (pressed === null || ends === null) return {};
        const scratch: ReconnectScratch = {
          edgeId: pressed.edgeId,
          moving: pressed.end,
          fixed: fixedEndOf(ends, pressed.end, opts),
          ends: ends as EdgeEnds<unknown>,
          current: { x: ctx.world.x, y: ctx.world.y },
          open: true,
          deps: ctx.deps,
        };
        // Routed as the edge's own `derivePath` will route it once the end moves.
        const resolver = targetsFor({ edge: scratch.edgeId, end: scratch.moving }, ends.routeOptions);
        const editable = edgeEditEligibility(opts.participants, scratch.edgeId, scratch.deps);

        return {
          kind: 'diagram-reconnect',
          onMove(moveCtx: InvocationCtx): void {
            scratch.current = { x: moveCtx.world.x, y: moveCtx.world.y };
          },
          overlay(): readonly OngoingOverlay[] | null {
            if (!scratch.open || !editable()) return null;
            return resolver.overlays(scratch.ends.trait, scratch.fixed, scratch.current, scratch.deps.view, scratch.moving);
          },
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            scratch.open = false;
            if (reason === 'cancel' || !editable()) return;
            const current = endsOf(scratch.edgeId);
            if (current === null || !offersPorts(current.edge, scratch.deps.view)) return;
            const target = resolver.target(scratch.fixed, { x: endCtx.world.x, y: endCtx.world.y }, scratch.deps.view);
            if (target === null || sameEnd(current, scratch.moving, target)) return;
            commit({ edgeId: scratch.edgeId, end: scratch.moving, target }, { ...endCtx, deps: scratch.deps });
          },
        };
      },
    },
    enabled: () => true as const,
  };
}

/** The binding that starts a reconnect: a drag pressed on an edge-end handle. */
export function reconnectBinding(actionId: string = RECONNECT_ACTION_ID): GestureBinding {
  return { spec: { kind: 'drag', target: `affordance:${EDGE_END_AFFORDANCE_KIND}` }, actionId, opts: { id: `${actionId}.drag` } };
}

/**
 * Reconnecting an edge end, as one entry to pass as `ambient` — after
 * `createDiagramPortsContribution` and `createDiagramWaypointsContribution`, since an edge's end sits on a port and
 * beside a route handle. It carries the handle layer and the drag.
 */
export function createDiagramEdgeEndsContribution<TPose>(
  opts: ReconnectOptions<TPose> & Omit<EdgeEndAffordanceOptions<TPose>, 'id'>,
): SurfaceContribution {
  const actionId = opts.id ?? RECONNECT_ACTION_ID;
  return {
    id: 'weasel-diagram-edge-ends',
    eligibility: { claimed: [EDGE_END_LAYER_ID] },
    // `opts.id` names the action; the layer keeps its own id.
    layers: [createEdgeEndLayer(opts.participants, opts.selected, { ...opts, id: EDGE_END_LAYER_ID })],
    actions: [createReconnectAction({ ...opts, id: actionId }), createClaimPressAction(GRAB_EDGE_END_ACTION_ID)],
    bindings: [
      reconnectBinding(actionId),
      ...claimPressBindings(GRAB_EDGE_END_ACTION_ID, EDGE_END_AFFORDANCE_KIND),
    ],
  };
}
