/**
 * The connect gesture — dragging one port onto another to author an edge.
 *
 * Connect is an ordinary drag binding, not a mode and not a tool of its own:
 * the binding is gated on a press landing on a port affordance, so a connect
 * starts from whatever tool happens to be active, and a press that is *not* on
 * a port falls through to the tool that wants it.
 *
 * *Which presses start a connect* is routing, and belongs to the binding spec.
 * *Which ports a live connect may land on* cannot be routing — the dispatcher
 * never re-reads the affordance under a moving pointer — so `canConnect`
 * filters the candidate set: the preview will not snap to an illegal port and
 * a release over it commits nothing.
 *
 * One resolver answers both the live preview and the commit, so the preview
 * cannot lie about what releasing will do.
 *
 * With `bodies`, a release over a participant's body away from any port lands
 * on the body (`connectTargets`); with `startFrom: 'body'`, so can the press.
 */
import { followerHome, type DropVerdict, insertLayerOf, pathNode } from '@weasel-js/core';
import type {
  Action, ProposedNode, GestureBinding, InvocationCtx, OngoingHandle, OngoingOverlay,
} from '@weasel-js/routing';
import { polylineFromPoints, type Point as Vec2 } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { isDev } from '@weasel-js/registry';
import { createTargets, DEFAULT_SNAP_RADIUS, edgeEndOf, isBodyEnd, type ConnectEnd } from './connectTargets';
import { DEFAULT_EDGE_STYLE } from './dataStyles';
import { EDGE_DERIVE_PATH, ROUTERS, edgeRouteOptionsOf, type edgeDerivePath, type Router } from './edge';
import { edgeEditEligibility } from './edgeEndLayer';
import { firstSight } from './firstSight';
import type { LineField } from './theme/styleField';
import { edgeStrokeOf } from './edgeStroke';
import type { FrameOptions } from './layoutFrame';
import type { DiagramEdge } from './edgeTrait';
import { PORT_AFFORDANCE_KIND, portScratchOf, type ParticipantSource } from './portAffordance';
import type { DiagramNodeReader } from './trait';
import type { Port } from './types';

/** The default action id, and what {@link connectBinding} points at. */
export const CONNECT_ACTION_ID = 'diagram.connect';

/** The edge end a reconnect is carrying: the scene id of the edge, and which end. */
export interface MovingEnd {
  edge: string;
  end: 'from' | 'to';
}

/** Whether an edge may run from `from` to `to`: `true`, `false` for a silent
 *  no, where the end never snaps, or a refusal, which the end snaps to and is
 *  drawn refused with the reason beside the pointer, and where a release
 *  lands nothing. `moving` is the end being dragged when the edge already
 *  exists, and absent for a new connect. */
export type CanConnect = (from: ConnectEnd, to: ConnectEnd, moving?: MovingEnd) => DropVerdict;

/** The edge a finished connect describes. Each end is a resolved port, or a
 *  body whose port the edge picks each time it is routed. */
export interface PendingEdge {
  from: ConnectEnd;
  to: ConnectEnd;
  /** Registry key for the router the new edge should name. */
  router: string;
}

/**
 * The shipped policy: a port may not join itself, and two ports that both
 * declare a `type` must declare the same one.
 *
 * A port with no type joins anything. Two different ports on the *same node*
 * may be joined: a self-edge is meaningful in a state machine. A body is
 * untyped, and never joins its own node.
 */
export const defaultCanConnect: CanConnect = (from, to) => {
  if (isBodyEnd(from) || isBodyEnd(to)) return from.nodeId !== to.nodeId;
  if (from.nodeId === to.nodeId && from.id === to.id) return false;
  if (from.type === undefined || to.type === undefined) return true;
  return from.type === to.type;
};

/** Options for {@link createConnectAction}. Only `participants` is required. */
export interface ConnectActionOptions<TPose> extends FrameOptions<TPose> {
  /** Where the droppable ports come from. The same source the port affordance
   *  reads, so what is grabbable and what is landable cannot disagree. */
  participants: ParticipantSource<TPose>;
  /** Default {@link CONNECT_ACTION_ID}. */
  id?: string;
  read?: DiagramNodeReader;
  /** Default {@link defaultCanConnect}. */
  canConnect?: CanConnect;
  /** Which ports a connect may land on: a port this turns away is never a
   *  target. The port affordance's option of the same name, so a port that is
   *  not shown cannot be dropped onto. Default: all of them. */
  showsPort?: (port: Port) => boolean;
  /** How near the pointer must come to a port, in world units, before the
   *  edge snaps to it. Default 16. */
  snapRadius?: number;
  /** Registry key the new edge names, and the router the preview draws with.
   *  Default `'straight'`. */
  router?: string;
  routers?: Readonly<Record<string, Router>>;
  /** A release over a participant's body, with no port in reach, lands on the
   *  body. Default false. */
  bodies?: boolean;
  /** `'body'`: a press that is not on a port starts from the participant
   *  under it. Default `'port'`, where such a press falls through. */
  startFrom?: 'port' | 'body';
  /**
   * Mints and commits the edge. Called once, on release over a valid target.
   *
   * Defaults to {@link commitEdgeToScene} against `deps.scene`. Override it to
   * choose the edge node's data, its layer, or its stroke.
   */
  commit?: (edge: PendingEdge, ctx: InvocationCtx) => void;
  /** What the default commit draws the edge with. Default {@link DEFAULT_EDGE_STROKE}.
   *  Ignored when `commit` is given. */
  edgeStroke?: Stroke;
  /** Fields of the connector's stroke owned by its author. */
  ownLine?: readonly LineField[];
  /** Defaults supplied by the source end of each new connector. */
  defaultsFrom?: (source: ConnectEnd) => { router?: string; edgeStroke?: Stroke; ownLine?: readonly LineField[] };
  /**
   * The `derivePath` the committed edge is drawn with, and what the preview routes
   * with. Default {@link EDGE_DERIVE_PATH}, which draws with the shipped `ROUTERS`
   * on the pose's own plane, reads the trait off `data.diagram`, and resolves a body
   * end among all of a shape's ports. With `routers`, `frame`, `read` or `showsPort`,
   * pass the one built over them (`edgeDerivePath({ routers, frame, read, showsPort })`)
   * and registered in the scene's registry, so the edge draws as its preview did and
   * survives `toJSON`; without one, development warns. The default commit gives the
   * edge this path; a `commit` of its own should draw the edge with it too.
   */
  edgeDerivePath?: ReturnType<typeof edgeDerivePath<TPose>>;
}

/** What a connect-authored edge is drawn with, when the consumer overrides
 *  nothing: what `diagramScene` draws an edge in with no theme. */
export const DEFAULT_EDGE_STROKE: Stroke = edgeStrokeOf(DEFAULT_EDGE_STYLE);
const DEFAULT_ROUTER = 'straight';

interface ConnectScratch {
  from: ConnectEnd;
  current: Vec2;
  open: boolean;
  /** The deps bag as it was at `start`. The dispatcher builds it once, so
   *  every later pump event carries `deps: {}` — an action that reads a dep at
   *  commit time reads nothing and commits nothing, silently. */
  deps: InvocationCtx['deps'];
}

/**
 * The binding that starts a connect: a drag whose press landed on the port
 * layer's own chrome.
 *
 * The string form of `target` rather than a predicate, because it ranks higher
 * in specificity: a bare `{ kind: 'drag' }` on the select tool cannot outrank it.
 */
export function connectBinding(actionId: string = CONNECT_ACTION_ID): GestureBinding {
  return {
    spec: { kind: 'drag', target: `affordance:${PORT_AFFORDANCE_KIND}` },
    actionId,
    opts: { id: `${actionId}.drag` },
  };
}

/** The action id that absorbs a press on a port. */
export const GRAB_PORT_ACTION_ID = 'diagram.grabPort';

/**
 * Absorbs a press on an affordance (a port by default), and does nothing else.
 *
 * A port claims the press **protocol**, not one gesture in it: `pointerDown`,
 * `click` and `drag` are a single claimable `'pointer'` token, and an exclusive
 * claim bars every binding whose target does not consult the affordance. So a
 * bundle that binds only `drag` leaves the pointerdown with nowhere to go, and
 * the dispatcher drops the press — the drag it would have grown into never
 * happens.
 */
export function createClaimPressAction(id: string = GRAB_PORT_ACTION_ID): Action {
  return {
    id,
    label: 'Grab port',
    group: 'diagram',
    invoker: { timing: 'immediate', run: () => {} },
    enabled: () => true as const,
  };
}

/** The two bindings that keep a port's claim from dropping the press. `kind`
 *  names another affordance that claims the press protocol the same way. */
export function claimPressBindings(
  actionId: string = GRAB_PORT_ACTION_ID,
  kind: string = PORT_AFFORDANCE_KIND,
): GestureBinding[] {
  return [
    { spec: { kind: 'pointerDown', target: `affordance:${kind}` }, actionId, opts: { id: `${actionId}.pointerDown` } },
    { spec: { kind: 'click', target: `affordance:${kind}` }, actionId, opts: { id: `${actionId}.click` } },
  ];
}

/**
 * The default commit: one leaf node carrying the edge trait, added to
 * `deps.scene`. One `add` is one history entry, so the edge undoes in one.
 *
 * The edge lands on the **source node's** layer rather than the bottom one,
 * and in a paged scene on the page both its ends are on, else in the page run
 * (`followerHome`).
 */
export function commitEdgeToScene(
  edge: PendingEdge, ctx: InvocationCtx, opts: { stroke?: Stroke; ownLine?: readonly LineField[]; derivePath?: ReturnType<typeof edgeDerivePath> } = {},
): void {
  const scene = ctx.deps.scene;
  if (scene === undefined) return;
  const trait: DiagramEdge = {
    from: edgeEndOf(edge.from),
    to: edgeEndOf(edge.to),
    router: edge.router,
    ...(opts.ownLine?.length ? { ownLine: opts.ownLine } : {}),
  };
  const source = scene.get(edge.from.nodeId as never);
  const dependsOn = [edge.from.nodeId as never, edge.to.nodeId as never];
  scene.add({
    kind: 'mark',
    layer: source?.layer ?? insertLayerOf(scene)!,
    parent: followerHome(scene as never, { dependsOn }) as never,
    pose: { x: 0, y: 0, width: 0, height: 0 } as never,
    data: { diagram: trait, stroke: opts.stroke ?? DEFAULT_EDGE_STROKE } as never,
    dependsOn,
    // Without this the edge re-resolves on every dependency move and paints
    // nothing. `EDGE_DERIVE_PATH` rather than a fresh `edgeDerivePath()` so the
    // scene can find its registry key and the edge survives `toJSON`.
    derivePath: (opts.derivePath ?? EDGE_DERIVE_PATH) as never,
  });
}

export { edgeEndOf };

const unwarned = firstSight();

/** The options the preview reads that the default commit's `EDGE_DERIVE_PATH` does not, by name. */
function unmatchedOptions(opts: Pick<ConnectActionOptions<unknown>, 'routers' | 'frame' | 'read' | 'showsPort'>): string[] {
  const out: string[] = [];
  if (opts.routers !== undefined && opts.routers !== ROUTERS) out.push('`routers`');
  if (opts.frame !== undefined) out.push('`frame`');
  if (opts.read !== undefined) out.push('`read`');
  if (opts.showsPort !== undefined) out.push('`showsPort`');
  return out;
}

/** In dev, warns once per action id that its preview reads `routers`, `frame`, `read` or `showsPort` while the
 *  default commit's `EDGE_DERIVE_PATH` reads none of them, so the edge redraws on release, or draws nothing. */
function warnUnmatchedCommit(id: string, opts: Pick<ConnectActionOptions<unknown>, 'routers' | 'frame' | 'read' | 'showsPort'>): void {
  if (!isDev()) return;
  const unmatched = unmatchedOptions(opts);
  if (unmatched.length === 0 || !unwarned(id)) return;
  console.warn(
    `@weasel-js/diagram: connect action "${id}" previews with its ${unmatched.join(', ')} but commits `
    + 'EDGE_DERIVE_PATH, which reads none of them; pass `edgeDerivePath` built over them, or `commit`',
  );
}

function connectDrawing(
  scratch: ConnectScratch, read: () => OngoingOverlay[] | null, stroke?: Stroke,
): Pick<OngoingHandle, 'overlay' | 'previewAdds'> {
  const scene = scratch.deps.scene;
  const layer = scene?.get(scratch.from.nodeId as never)?.layer;
  if (scene === undefined || layer === undefined || stroke === undefined) return { overlay: read };
  const id = scene.mintId();
  let last: { at: Vec2; version: number; chrome: OngoingOverlay[] | null; mark: ProposedNode | null } | undefined;
  const draw = () => {
    const at = scratch.current;
    const version = scene.getVersion();
    if (last?.at === at && last.version === version) return last;
    const overlays = read();
    const run = overlays?.find((entry) => entry.kind === 'polyline' && entry.role === 'connector');
    const mark = run?.kind === 'polyline' ? pathNode(id, polylineFromPoints(run.points), { stroke }, { layer }) : null;
    const chrome = mark && overlays ? overlays.filter((entry) => entry !== run) : overlays;
    return (last = { at, version, chrome, mark });
  };
  return {
    overlay: () => scratch.open ? draw().chrome : null,
    previewAdds: () => {
      const mark = scratch.open ? draw().mark : null;
      return mark === null ? null : [mark];
    },
  };
}

/**
 * The `diagram.connect` action: an ongoing drag whose preview is an ephemeral
 * edge and whose commit is one op batch.
 */
export function createConnectAction<TPose>(opts: ConnectActionOptions<TPose>): Action {
  const {
    id = CONNECT_ACTION_ID,
    canConnect = defaultCanConnect,
    snapRadius = DEFAULT_SNAP_RADIUS,
    router = DEFAULT_ROUTER,
  } = opts;
  const derivePath = opts.edgeDerivePath as ReturnType<typeof edgeDerivePath> | undefined;
  if (opts.commit === undefined && derivePath === undefined) warnUnmatchedCommit(id, opts as Parameters<typeof warnUnmatchedCommit>[1]);
  // Routed with the options the edge will be drawn with, so the preview is the committed edge.
  const drawnWith = derivePath === undefined ? null : edgeRouteOptionsOf<TPose>(derivePath);
  const targets = createTargets({
    ...opts, canConnect, snapRadius, bodies: opts.bodies ?? false, ...(drawnWith !== null ? { route: drawnWith } : {}),
  });

  /** What the press starts from: the pressed port, else — with
   *  `startFrom: 'body'` — the body under the pointer. */
  function startEnd(ctx: InvocationCtx): ConnectEnd | null {
    const pressed = portScratchOf(ctx.drag?.affordance);
    if (pressed !== null) return pressed.port;
    if (opts.startFrom !== 'body') return null;
    return targets.bodyEndAt(ctx.world, ctx.deps.view)?.end ?? null;
  }

  return {
    id,
    label: 'Connect',
    group: 'diagram',
    requires: ['scene', 'view'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const from = startEnd(ctx);
        // Nothing to start from. The binding spec is the gate; this is the
        // backstop, and an empty handle is how the dispatcher is told to fall
        // through.
        if (from === null) return {};
        const defaults = opts.defaultsFrom?.(from);
        const routerKey = defaults?.router ?? router;
        const stroke = defaults?.edgeStroke ?? opts.edgeStroke;
        const ownLine = defaults?.edgeStroke === undefined ? opts.ownLine : defaults.ownLine;
        const commit = opts.commit
          ?? ((edge: PendingEdge, ctx: InvocationCtx) => commitEdgeToScene(edge, ctx, {
            ...(stroke ? { stroke } : {}),
            ...(ownLine ? { ownLine } : {}),
            ...(derivePath ? { derivePath } : {}),
          }));
        // A source deleted, locked or hidden mid-drag stops the connect: nothing previews or commits.
        const live = edgeEditEligibility(opts.participants, from.nodeId, ctx.deps);
        const scratch: ConnectScratch = {
          from,
          current: { x: ctx.world.x, y: ctx.world.y },
          open: true,
          deps: ctx.deps,
        };

        const drawing = connectDrawing(scratch, () => {
          if (!scratch.open || !live()) return null;
          const edge: DiagramEdge = { from: edgeEndOf(scratch.from), to: {}, router: routerKey };
          return targets.overlays(edge, scratch.from, scratch.current, scratch.deps.view);
        }, defaults?.edgeStroke);
        return {
          ...drawing,
          kind: 'diagram-connect',
          onMove(moveCtx: InvocationCtx): void {
            scratch.current = { x: moveCtx.world.x, y: moveCtx.world.y };
          },
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            scratch.open = false;
            if (reason === 'cancel' || !live()) return;
            const to = targets.target(scratch.from, { x: endCtx.world.x, y: endCtx.world.y }, scratch.deps.view);
            if (to === null) return;
            // World and modifiers from the release; deps from the press.
            commit(
              { from: scratch.from, to, router: routerKey },
              { ...endCtx, deps: scratch.deps },
            );
          },
        };
      },
    },
    enabled: () => true as const,
  };
}
