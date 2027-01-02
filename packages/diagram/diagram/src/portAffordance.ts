import type { AffordanceClaim } from '@weasel-js/routing';
/**
 * Ports as affordances — what makes a painted port a grabbable one.
 *
 * A port is declared as an `AffordanceRegion`, so the kit's own region walk
 * supplies the hit-test, the screen-pixel hit radius, the cursor and the
 * exclusive claim that keeps a port drag out of the select tool's hands. The
 * walk runs on every pointerdown before any tool sees the event, so a port
 * answers whatever tool happens to be active.
 *
 * Two things about this are easy to get wrong, and both fail silently.
 *
 * **`targetId` is `null`.** The framework composes a target's rotation about
 * its bounds center for any region naming one, and `portsOf` has already
 * rotated the port. Naming the participant here would rotate it twice.
 *
 * **`hitKind` is not set.** On the registered-layer route the discriminator is
 * the layer's own id — `<SceneCanvas>` stamps the hit `layer:<RenderLayer.id>`
 * and carries `initialScratch` through as `payload`. A `hitKind` declared here
 * would take that kind's place, and a binding on {@link PORT_AFFORDANCE_KIND}
 * would never match.
 */
import { portLookIn, type PortLook } from './chromeColors';
import type {
  Affordance, AffordanceRegion, AffordanceRegionBase, ChromeState, PointRegionPaint, PointRegionShape,
} from '@weasel-js/core';
import type { CommandStroke, CommandFill } from '@weasel-js/paint';
import type { CursorSpec } from '@weasel-js/cursor';
import { paintsLayer, viewToTransform } from '@weasel-js/core';
import { ellipsePath } from '@weasel-js/geom';
import { createSettledCache } from '@weasel-js/geom/nd';
import { boxIndex, boxesMeeting, keyedIndex } from './keyedIndex';
import { frameFor, type FrameOptions } from './layoutFrame';
import { outlineRegistry } from './outline';
import { portsOf } from './ports';
import type { DiagramNodeLike, DiagramNodeReader } from './trait';
import type { Port } from './types';
import { payloadOf } from './payload';

/** The layer id this package composes its port regions into. */
export const PORT_LAYER_ID = 'diagram-ports';

/** The affordance kind a press on a port reports — what a binding's
 *  `target: 'affordance:...'` has to name. `<SceneCanvas>` builds it from
 *  {@link PORT_LAYER_ID}, so the two cannot drift. */
export const PORT_AFFORDANCE_KIND = `layer:${PORT_LAYER_ID}` as const;

/** A participant and the pose it is **painted** at. `effectivePose`, not
 *  `node.pose` — a port that answers from the document pose while its node is
 *  mid-drag sits somewhere the user can see the node is not. */
export interface ParticipantPose<TPose> {
  node: DiagramNodeLike;
  pose: TPose;
  /** Whether the scene skips drawing this participant, including under a consuming ancestor.
   *  `sceneParticipants` reads this from `nodeGates.parts`. */
  hidden?: boolean;
  /** Out of reach: locked, or on a locked layer. */
  locked?: boolean;
  /** The scene layer the node is painted on, which the asking view may not
   *  paint (`ChromeState.layerIsPainted`, `ViewApi.layerIsPainted`). */
  layer?: string;
}

/** Whether a participant's ports are drawn, grabbed and landed on. A hidden
 *  or locked node gets none, as it gets no selection or hover chrome either,
 *  and nor does one on a layer the asking view does not paint. */
export function offersPorts(
  p: { hidden?: boolean; locked?: boolean; layer?: string },
  view?: Parameters<typeof paintsLayer>[0],
): boolean {
  return p.hidden !== true && p.locked !== true && paintsLayer(view, p.layer);
}

/** Where the affordance gets its participants. A thunk rather than a scene so
 *  the geometry is testable without one, and so a consumer whose participants
 *  come from somewhere else needs no adapter.
 *
 *  With `generation`, the ports are read once per generation, so a frame paints
 *  them without reading any, and a press is tested against an index of them
 *  rather than every one: it must answer differently whenever the thunk can yield
 *  something different (`sceneParticipants` answers the scene's version,
 *  its overrides' generation, and its scroll's). */
export type ParticipantSource<TPose> = (() => Iterable<ParticipantPose<TPose>>) & {
  generation?: () => readonly unknown[];
};

/** What a press on a port hands the action that picks up the drag. Arrives as
 *  `InvocationCtx.drag.affordance.payload`. */
export interface PortScratch {
  /** `CommonAffordanceScratch.targetId` — becomes `AffordanceHit.targetIds`. */
  targetId: string;
  nodeId: string;
  portId: string;
  /** The port resolved at press time: where it was and which way it faces. */
  port: Port;
}

/** Options for {@link createPortAffordance}: which ports show, and how they
 *  are painted and hit. */
export interface PortAffordanceOptions<TPose> extends FrameOptions<TPose> {
  /** Also the chrome-caps visibility id. Default {@link PORT_LAYER_ID}. */
  id?: string;
  read?: DiagramNodeReader;
  /** Which participants show their ports. Default: all of them. Gate on
   *  selection or hover by reading `state`. */
  shows?: (node: DiagramNodeLike, state: ChromeState) => boolean;
  /** Which of a participant's ports show. Default: all of them. A port
   *  this turns away is not painted or grabbable, and passed with the connect
   *  options (as `createDiagramPortsContribution` and `DiagramView` do), no connect lands on it. */
  showsPort?: (port: Port) => boolean;
  /** Screen-pixel hit radius. Default 8, the kit's `HANDLE_BASE_PX`. */
  hitRadiusPx?: number;
  /** Screen-pixel size of the painted mark: a square's side, or a circle's
   *  diameter. Default 7. Omit `paint` entirely by passing 0 — a port the
   *  consumer draws itself is still hittable. */
  sizePx?: number;
  /** One fill for every port, or a function of the port — its `type`, say.
   *  A function is asked at each paint, so one that reads the theme follows a
   *  mode switch with no edit. With neither `fill` nor `stroke` set, the theme's
   *  `canvas-connector` and `canvas-port-edge`. */
  fill?: CommandFill | ((port: Port) => CommandFill);
  /** Hears that a `fill` function may answer differently, a theme or mode switch
   *  say (`watchThemeOf`), so the port layer repaints. Returns the stop. */
  fillChanged?: (fn: () => void) => () => void;
  stroke?: CommandStroke;
  /** Default `'square'`. */
  shape?: 'square' | 'circle';
  cursor?: CursorSpec;
  /** Default `'exclusive'` on pointer gestures: a drag from a port is a
   *  connect, never a move of the node underneath it. */
  strength?: 'exclusive' | 'shared';
}

const DEFAULT_HIT_PX = 8;
const DEFAULT_SIZE_PX = 7;

/** Read a port press's scratch back off the hit an action was handed. */
export function portScratchOf(hit: unknown): PortScratch | null {
  const payload = payloadOf(hit) as PortScratch | undefined;
  return payload !== undefined && typeof payload.portId === 'string' ? payload : null;
}

function withPaint(paint: PointRegionPaint | undefined): { paint?: PointRegionPaint } {
  return paint === undefined ? {} : { paint };
}

/** A port's region: a point, however it is painted. */
type PortRegion = AffordanceRegionBase & AffordanceClaim & { shape: PointRegionShape; paint?: PointRegionPaint };

/** Every participant's port, with its region once one is asked for and that region in the theme's look. */
interface PortAt<TPose> {
  participant: ParticipantPose<TPose>; port: Port; region?: PortRegion;
  /** The region in the theme's look, and the look it was made in. */
  themed?: { look: PortLook; region: PortRegion };
}

/** `participants`' ports, gated by nothing that reads the chrome state, held while the source's generation and the
 *  outline table they are cast onto hold, so painting reads no ports; and a hit index over them under the same key.
 *  A source with no generation is read afresh and has no index. */
function heldPorts<TPose>(participants: ParticipantSource<TPose>, portOpts: Parameters<typeof portsOf>[2]) {
  const source = participants.generation;
  const generation = source && ((): readonly unknown[] => [...source(), outlineRegistry.getVersion()]);
  const allPorts = (): PortAt<TPose>[] => {
    const at: PortAt<TPose>[] = [];
    for (const participant of participants()) {
      for (const port of portsOf(participant.node, participant.pose, portOpts)) at.push({ participant, port });
    }
    return at;
  };
  const held = createSettledCache<PortAt<TPose>[]>({ reads: 1 });
  const portsAt = (key: readonly unknown[]): PortAt<TPose>[] => held.read(key, allPorts) ?? allPorts();
  const index = keyedIndex(generation ?? (() => undefined), () => {
    const at = portsAt(generation!());
    return { at, boxes: boxIndex(at.map(({ port: { point: p } }) => [p.x, p.y, p.x, p.y] as const)) };
  });
  return { generation, portsAt, index };
}

/**
 * The affordance. Compose it into a layer with `composeAffordanceLayer` and
 * register that, in a contribution's `layers` or with `registerLayer`, the
 * routes that are hit-tested. A `Contribution.overlay` is painted and never hit.
 */
export function createPortAffordance<TPose>(
  participants: ParticipantSource<TPose>,
  opts: PortAffordanceOptions<TPose> = {},
): Affordance {
  const {
    id = PORT_LAYER_ID,
    hitRadiusPx = DEFAULT_HIT_PX,
    sizePx = DEFAULT_SIZE_PX,
    strength = 'exclusive',
  } = opts;
  const portOpts = { frame: frameFor(opts), ...(opts.read ? { read: opts.read } : {}) };
  const fillIsLive = typeof opts.fill === 'function' && sizePx > 0;
  const themed = opts.fill === undefined && opts.stroke === undefined && sizePx > 0;
  // The theme's look in the view painting: the same object until a color of it changes, so a port's region can be too.
  let last: { key: string; look: PortLook } | undefined;
  const themedLook = (state: ChromeState): PortLook | undefined => {
    if (!themed) return undefined;
    const look = portLookIn(state);
    const key = JSON.stringify(look);
    if (last?.key !== key) last = { key, look };
    return last.look;
  };
  const paintOf = (port: Port, given?: PortLook): PointRegionPaint | undefined => {
    if (sizePx <= 0) return undefined;
    const fill = typeof opts.fill === 'function' ? opts.fill(port) : opts.fill;
    const look = given ?? { ...(fill ? { fill } : {}), ...(opts.stroke ? { stroke: opts.stroke } : {}) };
    if (opts.shape !== 'circle') return { kind: 'square', sizePx, ...look };
    return {
      kind: 'custom',
      // An affordance layer paints in screen pixels, so the mark stays one size at any zoom.
      draw: ({ world, view }) => {
        const t = viewToTransform(view);
        const x = t.panX + world.x * t.zoom.x - sizePx / 2;
        const y = t.panY + world.y * t.zoom.y - sizePx / 2;
        return [{ kind: 'path', path: ellipsePath({ x, y, width: sizePx, height: sizePx }), ...look }];
      },
    };
  };

  const regionOf = (node: DiagramNodeLike, port: Port): PortRegion => ({
    id: `${node.id}:${port.id}`,
    targetId: null,
    shape: { kind: 'point', x: port.point.x, y: port.point.y, hitRadiusPx },
    ...(fillIsLive || themed ? {} : withPaint(paintOf(port))),
    ...(opts.cursor !== undefined ? { cursor: opts.cursor } : {}),
    ...(strength === 'exclusive' ? { strength, claimedKinds: ['pointer'] as const } : { strength }),
    bind: () => ({
      initialScratch: {
        targetId: node.id,
        nodeId: node.id,
        portId: port.id,
        port,
      } satisfies PortScratch,
    }),
  });
  const shown = (participant: ParticipantPose<TPose>, state: ChromeState): boolean =>
    offersPorts(participant, state) && (opts.shows === undefined || opts.shows(participant.node, state));
  const showsPort = (port: Port): boolean => opts.showsPort === undefined || opts.showsPort(port);

  const { generation, portsAt, index } = heldPorts(participants, portOpts);
  // A fill function may read state the generation does not cover, a theme's mode say, so its
  // answer is asked at each paint rather than held with the port's place.
  const regionAt = (entry: PortAt<TPose>, look: PortLook | undefined): PortRegion => {
    const base = (entry.region ??= regionOf(entry.participant.node, entry.port));
    if (fillIsLive) return { ...base, ...withPaint(paintOf(entry.port)) };
    if (look === undefined) return base;
    if (entry.themed?.look !== look) entry.themed = { look, region: { ...base, ...withPaint(paintOf(entry.port, look)) } };
    return entry.themed.region;
  };

  const regions = (state: ChromeState): readonly AffordanceRegion[] => {
    const out: AffordanceRegion[] = [];
    const look = themedLook(state);
    if (generation !== undefined) {
      for (const entry of portsAt(generation())) {
        if (shown(entry.participant, state) && showsPort(entry.port)) out.push(regionAt(entry, look));
      }
      return out;
    }
    for (const participant of participants()) {
      if (!shown(participant, state)) continue;
      for (const port of portsOf(participant.node, participant.pose, portOpts)) {
        if (showsPort(port)) out.push(regionAt({ participant, port }, look));
      }
    }
    return out;
  };

  return {
    id,
    regions,
    regionsAt(state, wx, wy, view) {
      const built = index();
      // A port is hit within `hitRadiusPx` of its point on screen, along each axis.
      const rx = hitRadiusPx / Math.abs(view.scale.x);
      const ry = hitRadiusPx / Math.abs(view.scale.y);
      const near = built && boxesMeeting(built.boxes, wx - rx, wy - ry, wx + rx, wy + ry);
      if (!built || !near) return regions(state);
      const out: AffordanceRegion[] = [];
      const look = themedLook(state);
      for (const i of near) {
        const entry = built.at[i]!;
        if (shown(entry.participant, state) && showsPort(entry.port)) out.push(regionAt(entry, look));
      }
      return out;
    },
  };
}
