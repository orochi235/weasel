import { gatherSnapCandidates, resolveHolding, resolvedSnapMarks, snapSourcesFor, type GatheredCandidate, type SnapBegin, type SnapCollect, type SnapOutcome, type SnapOutcomeStore, type SnapProbeAt, type SnapSession, type SnapSource } from '@weasel-js/core/engine';
import { resolveSnap, type Flat } from '@weasel-js/geom/nd';
import {
  add, cross, dot, len, normalize, scale, sub, transformPoint4, type Vec3,
} from '@weasel-js/geom/3d';
import { cameraBasis, unitUpFor } from '../camera';
import { castOntoPlane, projectPoint, projectThrough, rectOf, viewProjectionOf, type Viewport3d } from '../project';
import { inDepth, projectAabbToScreen } from '../screen';
import { foldedIn, lodStateOf, viewportOf, type World3d } from '../world';
import { drawnAsIn, type LodState } from '@weasel-js/core';
import { inputFlat3d, planeBasis, tuple, vec3Of } from './plane';
import { landingOf, type Landing3d } from './landing';
import { boxProbes, subjectOf } from './probes3d';
import { createSnapReach3d, type Lens3d } from './reach3d';
import type { Point } from '@weasel-js/geom';

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/** What a 3D session runs on. */
export interface Session3dInputs<TData, TLayer extends string> {
  req: SnapBegin;
  world: World3d<TData, TLayer>;
  /** In source order: earlier wins a full tie. */
  sources: readonly SnapSource<Vec3>[];
  /** The reach of a source that sets none, in screen px. */
  reachPx: number;
  store: SnapOutcomeStore<Vec3>;
  /** The view whose camera the gesture is cast through. */
  viewId?: string | null | undefined;
}

/**
 * The plane a gesture's pointer is cast onto, `normal · p = offset`, and how
 * its δ is read: as the world distance between where `anchor` and the
 * pointer's offset from the press cast onto that plane, held to `along` when
 * the gesture moves along a line. For a level move, `anchor` is the screen
 * point `translate` casts from, so a δ handed back as a screen point is the
 * delta `translate` makes of it.
 */
interface Frame {
  plane(vp: Viewport3d): { normal: Vec3; offset: number } | null;
  anchor(vp: Viewport3d): Point | null;
  probes(anchorWorld: Vec3): readonly SnapProbeAt<Vec3>[];
  /** The point the landing is measured from, given where the press cast. */
  from(anchorWorld: Vec3): Vec3;
  along?: Vec3;
  /** Where a move along a line lands before any cast has: where it began. */
  rest?: Landing3d;
}

/**
 * A snap session over a 3D world: ctx points are screen points. A move runs
 * on the plane through its subject normal to `up`, or along `req.along` on
 * the plane through it facing the camera; an insert runs on the ground. Each
 * returns the screen point whose cast lands where the snap put it, and the
 * world point itself as its landing (`Landing3d`). Other gestures pass their
 * input through.
 */
export function createSession3d<TData, TLayer extends string>(inputs: Session3dInputs<TData, TLayer>): SnapSession {
  const { req, world, store } = inputs;
  const up = unitUpFor(world.up);
  const basis = planeBasis(up);
  const frame = frameOf(req, world, up);
  const sources = snapSourcesFor(inputs.sources, req.gesture);
  const offering = offeringOf(inputs);
  // A line move keeps its last landing, unheld, through a frame that casts nothing, rather than falling back to a
  // level one; before its first cast, it stays where it began.
  let last: { point: Point; landing: Landing3d } | null = null;
  const unsnapped = (p: Point): SnapOutcome => {
    store.set([]);
    store.setHeld(false);
    const kept = frame?.rest && (last ?? { point: req.press, landing: frame.rest });
    return kept ? { ...kept, held: false, marks: [] } : { point: p, held: false, marks: [] };
  };
  return {
    at(p, mods) {
      if (!frame) return unsnapped(p);
      const vp = viewportOf(world, inputs.viewId);
      const plane = frame.plane(vp);
      const found = plane && castFrom(req, frame, plane, vp, p);
      if (!plane || !found) return unsnapped(p);
      const { screen, base, anchor, hit, pressed } = found;
      const cast = sub(hit, anchor);
      const delta0 = frame.along ? scale(frame.along, dot(cast, frame.along)) : cast;
      const origin = req.origin ? castOntoPlane(vp, req.origin, plane.normal, plane.offset) : null;
      const input = frame.along
        ? { at: [0, 0, 0], dirs: [tuple(frame.along)] }
        : inputFlat3d(req.constrain, mods.constrain && (pressed || req.constrain !== 'axis'), basis, delta0, origin ? sub(origin, anchor) : ZERO);
      const probes = frame.probes(anchor);
      const at = probes.map((q) => ({ id: q.id, at: tuple(q.at), role: q.role }));
      const lens = { viewProjection: viewProjectionOf(vp), rect: rectOf(vp) };
      const resolve = (kept: readonly GatheredCandidate<Vec3>[]) => resolveSnap({
        probes: at,
        input,
        delta0: tuple(delta0),
        candidates: kept,
        toScreen: (w) => {
          const s = projectThrough(vec3Of(w), lens.viewProjection, lens.rect);
          return s ? [s.x, s.y] : [NaN, NaN];
        },
      });
      // Where the input holds the move with nothing to snap to; the resolver measures reach from there.
      let delta = vec3Of(resolve([]).delta);
      let held = false;
      let met: readonly { probe: string; locus: Flat }[] = [];
      if (mods.suspend) {
        store.set([]);
        store.setHeld(false);
      } else {
        const res = resolveHolding(candidatesOf(inputs, offering(), sources, probes, delta, lens, origin, input), resolve, vec3Of);
        delta = vec3Of(res.delta);
        held = res.members.length > 0;
        met = res.members;
        store.set(resolvedSnapMarks(res.satisfied, delta));
        store.setHeld(held);
      }
      const landed = projectPoint(add(anchor, delta), vp);
      if (!landed) return unsnapped(p);
      last = {
        point: { x: base.x + landed.x - screen.x, y: base.y + landed.y - screen.y },
        landing: landingOf(frame.from(anchor), delta, input.dirs, probes, met),
      };
      return { ...last, held, marks: store.get() };
    },
    angle: (theta) => ({ theta, marks: [] }),
    end() {
      store.set([]);
      store.setHeld(false);
    },
  };
}

/** What one frame's move is measured from: the pointer at `base` stands for the screen point `screen`, which casts to
 *  `anchor`, and the pointer now casts to `hit`. */
interface Cast {
  screen: Point;
  base: Point;
  anchor: Vec3;
  hit: Vec3;
  /** Whether `base` is the press. */
  pressed: boolean;
}

/** The {@link Cast} of the pointer at `p`, or null when it meets no plane. A point gesture whose own press meets none
 *  is measured from `p` itself, so it lands where one pressed there would. */
function castFrom(req: SnapBegin, frame: Frame, { normal, offset }: { normal: Vec3; offset: number }, vp: Viewport3d, p: Point): Cast | null {
  const screen = frame.anchor(vp);
  if (!screen) return null;
  const anchor = castOntoPlane(vp, screen, normal, offset);
  if (!anchor && req.gesture === 'point') {
    const at = castOntoPlane(vp, p, normal, offset);
    return at && { screen: p, base: p, anchor: at, hit: at, pressed: false };
  }
  const hit = castOntoPlane(vp, { x: screen.x + p.x - req.press.x, y: screen.y + p.y - req.press.y }, normal, offset);
  return anchor && hit && { screen, base: req.press, anchor, hit, pressed: true };
}

function frameOf<TData, TLayer extends string>(req: SnapBegin, world: World3d<TData, TLayer>, up: Vec3): Frame | null {
  if (req.gesture === 'point') {
    return {
      plane: () => ({ normal: up, offset: 0 }),
      anchor: () => req.press,
      probes: (at) => [{ id: 'pointer', at, role: 'pointer' }],
      from: (at) => at,
    };
  }
  if (req.gesture !== 'move') return null;
  const subject = subjectOf(world, req.ids ?? [], up);
  if (!subject) return null;
  const probes = boxProbes(subject.box);
  const from = () => subject.anchor.position;
  const along = alongOf(req.along);
  if (along) {
    // Where `axisHandles` draws the handle, so the drag is measured at its depth.
    const center = scale(add(subject.box.min, subject.box.max), 0.5);
    const at = subject.anchor.position;
    return {
      along,
      rest: { from: at, to: at },
      plane(vp) {
        const normal = facingAlong(normalize(sub(center, cameraBasis(vp.camera, vp.up).eye)), along);
        return normal && { normal, offset: dot(normal, center) };
      },
      anchor: (vp) => projectPoint(center, vp),
      probes: () => probes,
      from,
    };
  }
  return {
    plane: () => ({ normal: up, offset: subject.anchor.height }),
    anchor(vp) {
      const box = projectAabbToScreen(subject.anchor.box, viewProjectionOf(vp), rectOf(vp));
      return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
    },
    probes: () => probes,
    from,
  };
}

/** `along` as a unit direction, or undefined for none or one with no length. */
function alongOf(along: readonly number[] | undefined): Vec3 | undefined {
  if (!along || along.length !== 3) return undefined;
  const v = { x: along[0]!, y: along[1]!, z: along[2]! };
  const n = len(v);
  return n > 0 && Number.isFinite(n) ? (n === 1 ? v : scale(v, 1 / n)) : undefined;
}

/** The normal of the plane containing `along` that most faces a line of sight `sight`, or null when `along` runs
 *  down it. */
function facingAlong(sight: Vec3, along: Vec3): Vec3 | null {
  const n = sub(sight, scale(along, dot(sight, along)));
  return len(n) < 1e-6 ? null : normalize(n);
}

/** What sources are told of the nodes the gesture's view shows. */
type Offering = Pick<SnapCollect<Vec3>, 'exclude' | 'drawnAs' | 'drawnGeneration'>;

/** The nodes that offer nothing, read each frame: what the gesture moves, and what its view does not draw as itself. The
 *  same list while neither changes, so what is worked out from it can be kept. */
function offeringOf<TData, TLayer extends string>({ req, world, viewId }: Session3dInputs<TData, TLayer>): () => Offering {
  const own = req.exclude ?? req.ids ?? [];
  let last: { lod: LodState; generation: number | undefined; offering: Offering } | null = null;
  return () => {
    const lod = lodStateOf(world, viewId);
    if (!lod) return { exclude: own };
    const generation = lod.generation?.();
    if (last?.lod === lod && generation !== undefined && last.generation === generation) return last.offering;
    const folded = Array.from(foldedIn(world.scene, lod), ([id]) => id);
    const offering: Offering = {
      exclude: folded.length > 0 ? [...own, ...folded] : own,
      drawnAs: drawnAsIn(world.scene as never, lod), drawnGeneration: generation ?? NaN,
    };
    last = { lod, generation, offering };
    return offering;
  };
}

function candidatesOf<TData, TLayer extends string>(
  inputs: Session3dInputs<TData, TLayer>, offering: Offering, sources: readonly SnapSource<Vec3>[], probes: readonly SnapProbeAt<Vec3>[],
  held: Vec3, lens: Lens3d, origin: Vec3 | null, input: Flat,
): GatheredCandidate<Vec3>[] {
  const { req } = inputs;
  const shifted = probes.map((q) => ({ ...q, at: add(q.at, held) }));
  const dirs = input.dirs.map(vec3Of);
  const found = gatherSnapCandidates(sources, shifted, (_source, offered, reachPx) => ({
    gesture: req.gesture, probes: offered, delta0: held, ...offering,
    ...(req.ids ? { ids: req.ids } : {}),
    ...(req.parent !== undefined ? { parent: req.parent } : {}),
    ...(origin ? { origin } : {}),
    ...createSnapReach3d(lens, dirs, reachPx),
  }), { toVec: tuple, reachPx: inputs.reachPx, ...(origin ? { origin } : {}) });
  const probeAt = new Map(probes.map((q) => [q.id, q.at]));
  return found.filter((c) => c.required || !parallel(c.locus, input)).map((c) => (c.required ? c : {
    ...c,
    // `toScreen` still measures past the far plane, so a target the camera clips is let go here.
    holds: (delta) => c.holds?.(delta) !== false
      && inDepth(transformPoint4(lens.viewProjection, add(probeAt.get(c.probe)!, delta))),
  }));
}

/** Whether `locus` is a plane every direction of `input` runs along: the
 *  gesture's own plane or one parallel to it, which the move alone meets or
 *  misses — for a level move, the planes height alone decides. */
function parallel(locus: Flat, input: Flat): boolean {
  if (locus.dirs.length !== 2) return false;
  const n = cross(vec3Of(locus.dirs[0]!), vec3Of(locus.dirs[1]!));
  return input.dirs.every((d) => Math.abs(dot(n, vec3Of(d))) <= 1e-9 * len(n) * len(vec3Of(d)));
}
