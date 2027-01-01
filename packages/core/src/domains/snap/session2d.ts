import { resolveSnap } from '@weasel-js/geom/nd';
import type { View, Point } from '@weasel-js/geom';
import type { DebugSink } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PlaneMap } from 'core/viewport/parallax';
import type { SnapBegin, SnapOutcome, SnapSession } from 'interactions/actions/depTypes/snapDep';
import { canLockAspect } from 'interactions/gestures/resizeHandles';
import { snapAngle } from './angle2d';
import { inputFlat } from './inputSubspace';
import { gatherSnapCandidates, resolveHolding, resolvedSnapMarks, snapSourcesFor, type GatheredCandidate } from './gather';
import { recordSnapCandidates } from './debugCandidates';
import { markFromPlane } from './marks';
import { createSnapReach2d } from './reach';
import { createSnapOutcomeStore, type SnapOutcomeStore } from './outcomeStore';
import { lockedResizeProbes, resizedBox, resizeSides, resizeSubject, type ResizeSubject } from './resizeBox';
import { pxPerUnit, screenOf } from './screen';
import { createSnapDetail } from './detail';
import type { DrawnRungs } from 'core/scene/nodeState/nodeLod';
import type { SnapCollect, SnapFrame, SnapMark, SnapProbeAt, SnapSource } from './types';

/** The canvas's reach when neither a source nor the kit settings name one. */
export const DEFAULT_SNAP_PX = 8;

/** What a 2D session runs on, captured at press. */
export interface Session2dInputs {
  req: SnapBegin;
  /** In source order: earlier wins a full tie. */
  sources: readonly SnapSource[];
  /** At press. */
  probes: readonly SnapProbeAt[];
  /** A move's subject: its drawn box at press. */
  box?: Bounds | null;
  /** A resize's box and frame. */
  resize?: ResizeSubject | null;
  /** `id`'s drawn box now, for sources measuring the scene the way the
   *  subject's box was. */
  drawnBox?: (id: string) => Bounds | undefined;
  view(): View | null;
  /** The reach of a source that sets none, in screen px. */
  reachPx: number;
  scene?: Scene<unknown, string, unknown>;
  /** `id`'s world rotation, for angle targets; undefined for a node that
   *  cannot turn. */
  rotationOf?: (id: string) => number | undefined;
  /** `id`'s box frame, for sources that work in a container's axes. */
  frameOf?: (id: string) => SnapFrame | undefined;
  store: SnapOutcomeStore;
  /** What the gesture's view draws each node as, read each frame. */
  lod?: () => DrawnRungs | undefined;
  layerIsPainted?: (layer: string) => boolean;
  /** Nodes that offer no targets. Default `req.ids`. */
  exclude?: readonly string[];
  /** Where each frame's candidates are recorded, cleared at `end`. */
  debug?: Pick<DebugSink, 'snapWriter'>;
}

/** A snap session over a 2D canvas: ctx points are world points. */
export function createSession2d(given: Session2dInputs): SnapSession {
  const { req, store } = given;
  // Resolved once, so every frame hands sources the same array.
  const inputs = { ...given, exclude: given.exclude ?? req.exclude ?? req.ids ?? [] };
  const sources = snapSourcesFor(inputs.sources, req.gesture);
  const fixed = collectAtPress(inputs);
  const detail = createSnapDetail(inputs);
  const out = store.writer();
  const debug = inputs.debug?.snapWriter();
  // An aspect-locked resize's probes, offered while the lock is held.
  const aspectEligible = req.constrain === 'aspect' && inputs.resize != null && canLockAspect(inputs.resize.bounds);
  const locked = aspectEligible && inputs.resize ? lockedResizeProbes(inputs.probes, inputs.resize) : inputs.probes;
  return {
    at(p, mods) {
      const delta0 = { x: p.x - req.press.x, y: p.y - req.press.y };
      const input = inputFlat(req, mods, delta0, inputs.resize);
      const view = inputs.view();
      const plane = req.plane?.() ?? null;
      const aspect = mods.constrain && aspectEligible;
      const probesAt = aspect ? locked : inputs.probes;
      const probes = probesAt.map((q) => ({ id: q.id, at: [q.at.x, q.at.y], role: q.role }));
      const toScreen = screenOf(view, plane);
      const resolve = (kept: readonly GatheredCandidate<Point>[]) =>
        resolveSnap({ probes, input, delta0: [delta0.x, delta0.y], candidates: kept, toScreen });
      // Where the input holds the gesture with nothing to snap to; the resolver measures reach from there.
      const h = resolve([]).delta;
      if (mods.suspend) {
        debug?.write([]);
        out.write([], false);
        return outcome(req.press, h, false, []);
      }
      const heldTo = { x: h[0]!, y: h[1]! };
      const subject = subjectAt(inputs, heldTo, aspect);
      const candidates = collectAll(sources, probesAt, { ...fixed, ...subject, ...detail() }, { delta0: heldTo, pointer: { x: p.x, y: p.y }, view, plane }, inputs.reachPx);
      const res = resolveHolding(candidates, resolve, (d) => ({ x: d[0]!, y: d[1]! }));
      if (debug?.enabled()) recordSnapCandidates(debug, candidates, res, resolve, probesAt, h, plane);
      const delta = { x: res.delta[0], y: res.delta[1] };
      const marks = resolvedSnapMarks(res.satisfied, delta);
      const taken = res.members.length > 0;
      out.write(plane ? marks.map((m) => markFromPlane(m, plane)) : marks, taken);
      return outcome(req.press, res.delta, taken, marks);
    },
    angle: (theta, mods, radius) => snapAngle(inputs, sources, theta, mods, out, radius, debug),
    end() {
      debug?.end();
      out.end();
    },
  };
}

function outcome(press: Point, delta: readonly number[], held: boolean, marks: readonly SnapMark[]): SnapOutcome {
  return { point: { x: press.x + delta[0], y: press.y + delta[1] }, held, marks };
}

/** What a source is told that holds from press to release. */
type FixedCollect = Pick<SnapCollect, 'gesture' | 'ids' | 'parent' | 'exclude' | 'drawnBox' | 'origin' | 'also' | 'scene' | 'frameOf'>;

/** What changes from one frame to the next. */
interface Frame {
  delta0: Point;
  pointer: Point;
  view: View | null;
  plane: PlaneMap | null;
}

function collectAtPress(inputs: Session2dInputs): FixedCollect {
  const { req } = inputs;
  return {
    gesture: req.gesture,
    ...(req.ids ? { ids: req.ids } : {}),
    ...(req.parent !== undefined ? { parent: req.parent } : {}),
    exclude: inputs.exclude ?? [],
    ...(inputs.drawnBox ? { drawnBox: inputs.drawnBox } : {}),
    ...(req.origin ? { origin: req.origin } : {}),
    ...(req.also ? { also: req.also } : {}),
    ...(inputs.scene ? { scene: inputs.scene } : {}),
    ...(inputs.frameOf ? { frameOf: inputs.frameOf } : {}),
  };
}

function collectAll(
  sources: readonly SnapSource[], probesAtPress: readonly SnapProbeAt[],
  fixed: FixedCollect & Pick<SnapCollect, 'box' | 'sides' | 'boxAt' | 'drawnAs' | 'drawnGeneration'>, { delta0, pointer, view, plane }: Frame, reachPx: number,
): GatheredCandidate<Point>[] {
  const per = pxPerUnit(view, plane);
  const probes = probesAtPress.map((q) => ({ ...q, at: { x: q.at.x + delta0.x, y: q.at.y + delta0.y } }));
  return gatherSnapCandidates(sources, probes, (_source, offered, sourceReach) => ({
    ...fixed, probes: offered, delta0, pointer,
    ...(plane ? { plane } : {}),
    ...createSnapReach2d(sourceReach, per),
  }), { toVec: (p) => [p.x, p.y], reachPx, ...(fixed.origin ? { origin: fixed.origin } : {}) });
}

/** The subject's box where `delta0` puts it, the sides that move, and where
 *  any other move would put it; a resize's aspect-locked with `aspect`. */
function subjectAt(
  { box, resize }: Pick<Session2dInputs, 'box' | 'resize'>, delta0: Point, aspect: boolean,
): Pick<SnapCollect, 'box' | 'sides' | 'boxAt'> {
  if (resize) {
    return {
      box: resizedBox(resize, delta0, aspect), sides: resizeSides(resize, delta0, aspect), boxAt: (d) => resizedBox(resize, d, aspect),
    };
  }
  if (!box) return {};
  const boxAt = (d: Point): Bounds => ({ ...box, x: box.x + d.x, y: box.y + d.y });
  return { box: boxAt(delta0), boxAt };
}

/** A session no source answers: it only holds the point to the gesture's
 *  input subspace, as when a host provides no `snap` dep. */
export function createBareSnapSession(req: SnapBegin): SnapSession {
  return createSession2d({
    req,
    sources: [],
    probes: [],
    resize: req.gesture === 'resize' && req.handle && req.box ? resizeSubject(req.box, req.handle) : null,
    view: () => null,
    reachPx: 0,
    store: createSnapOutcomeStore(),
  });
}
