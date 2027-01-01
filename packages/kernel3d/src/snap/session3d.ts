import { createSnapDetail, gatherSnapCandidates, resolveHolding, resolvedSnapMarks, snapSourcesFor, type GatheredCandidate, type SnapBegin, type SnapCollect, type SnapOutcome, type SnapOutcomeStore, type SnapProbeAt, type SnapSession, type SnapSource } from '@weasel-js/core/engine';
import { resolveSnap, type Flat } from '@weasel-js/geom/nd';
import {
  add, cross, dot, len, normalize, scale, sub, transformPoint4, type Vec3,
} from '@weasel-js/geom/3d';
import { cameraBasis, unitUpFor } from '../orbit/camera';
import { groundAxes } from '../world/ground';
import { castOntoPlane, projectPoint, projectThrough, rectOf, viewProjectionOf, type Viewport3d } from '../projection/project';
import { inDepth } from '../projection/screen';
import { dragOnLevel, heldInReach, levelAnchor, type LevelDrag } from '../projection/screenPose';
import { foldedIn, lodStateOf, viewportOf, type World3d } from '../world/world';
import { drawnAsIn, type LodState } from '@weasel-js/core';
import { inputFlat3d, tuple, vec3Of } from './plane';
import { landingOf, type Landing3d } from './landing';
import { boxProbes, subjectOf } from './probes3d';
import { createSnapReach3d, type Lens3d } from './reach3d';
import { lerp, type Point } from '@weasel-js/geom';

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/** What a 3D session runs on. */
export interface Session3dInputs<TData, TLayer extends string> {
  req: SnapBegin;
  layerIsPainted?: SnapBegin['layerIsPainted'];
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
  /** The height a level move keeps, for a cast that stops where the camera's drawing does. */
  level?: number;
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
  const { u, v } = groundAxes(up).dirs;
  const frame = frameOf(req, world, up);
  const sources = snapSourcesFor(inputs.sources, req.gesture);
  const offering = offeringOf(inputs);
  // A line move keeps its last landing, unheld, through a frame that casts nothing, rather than falling back to a
  // level one; before its first cast, it stays where it began.
  let last: { point: Point; landing: Landing3d } | null = null;
  const out = store.writer();
  const unsnapped = (p: Point): SnapOutcome => {
    out.write([], false);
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
      const { screen, base, drag, pressed } = found;
      const anchor = drag.from;
      const cast = sub(drag.to, anchor);
      const delta0 = frame.along ? scale(frame.along, dot(cast, frame.along)) : cast;
      const origin = req.origin ? castOntoPlane(vp, req.origin, plane.normal, plane.offset) : null;
      const input = frame.along
        ? { at: [0, 0, 0], dirs: [tuple(frame.along)] }
        : inputFlat3d(req.constrain, mods.constrain && (pressed || req.constrain !== 'axis'), [u, v], delta0, origin ? sub(origin, anchor) : ZERO);
      const probes = frame.probes(anchor);
      const at = probes.map((q) => ({ id: q.id, at: tuple(q.at), role: q.role }));
      const lens = { viewProjection: viewProjectionOf(vp), rect: rectOf(vp) };
      const inputAt = tuple(anchor);
      const resolve = (kept: readonly GatheredCandidate<Vec3>[]) => resolveSnap({
        probes: at,
        input,
        inputAt,
        delta0: tuple(delta0),
        candidates: kept,
        toScreen: (w) => {
          const s = projectThrough(vec3Of(w), lens.viewProjection, lens.rect);
          return s ? [s.x, s.y] : [NaN, NaN];
        },
      });
      // Where the input holds the move with nothing to snap to; the resolver measures reach from there.
      const free = vec3Of(resolve([]).delta);
      let delta = heldInReach(vp, drag, free, input);
      let held = false;
      let met: readonly { probe: string; locus: Flat }[] = [];
      let marks: Parameters<typeof out.write>[0] = [];
      if (!mods.suspend) {
        const depth = snapDepthOf(vp, drag, lens);
        const res = resolveHolding(candidatesOf(inputs, offering(), sources, probes, free, lens, origin, input, depth), resolve, vec3Of);
        if (res.members.length > 0) {
          delta = vec3Of(res.delta);
          held = true;
          met = res.members;
        }
        marks = resolvedSnapMarks(res.satisfied, delta);
      }
      out.write(marks, held);
      const landed = projectPoint(add(anchor, delta), vp);
      if (!landed) return unsnapped(p);
      last = {
        point: { x: base.x + landed.x - screen.x, y: base.y + landed.y - screen.y },
        landing: landingOf(frame.from(anchor), delta, input, probes, met),
      };
      return { ...last, held, marks };
    },
    angle: (theta) => ({ theta, marks: [] }),
    end() {
      out.end();
    },
  };
}

/** The pointer's drag of `d` from the frame's anchor, in world: held to what the camera draws for a level move, as
 *  `translate` holds it, and to nothing for the rest. */
function dragOf(vp: Viewport3d, frame: Frame, plane: { normal: Vec3; offset: number }, screen: Point, d: Point): LevelDrag | null {
  if (frame.level !== undefined) return dragOnLevel(vp, screen, d, plane.normal, frame.level);
  const from = castOntoPlane(vp, screen, plane.normal, plane.offset);
  const to = from && castOntoPlane(vp, { x: screen.x + d.x, y: screen.y + d.y }, plane.normal, plane.offset);
  return from && to ? { from, to, reach: Infinity } : null;
}

/** What one frame's move is measured from: the pointer at `base` stands for the screen point `screen`, whose cast is
 *  where `drag` begins. */
interface Cast {
  screen: Point;
  base: Point;
  drag: LevelDrag;
  /** Whether `base` is the press. */
  pressed: boolean;
}

/** The {@link Cast} of the pointer at `p`, or null when it meets no plane. A point gesture whose own press meets none
 *  is measured from `p` itself, so it lands where one pressed there would. */
function castFrom(req: SnapBegin, frame: Frame, plane: { normal: Vec3; offset: number }, vp: Viewport3d, p: Point): Cast | null {
  const screen = frame.anchor(vp);
  if (!screen) return null;
  const drag = dragOf(vp, frame, plane, screen, { x: p.x - req.press.x, y: p.y - req.press.y });
  if (drag) return { screen, base: req.press, drag, pressed: true };
  if (req.gesture !== 'point') return null;
  const at = castOntoPlane(vp, p, plane.normal, plane.offset);
  return at && { screen: p, base: p, drag: { from: at, to: at, reach: Infinity }, pressed: false };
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
    level: subject.anchor.height,
    plane: () => ({ normal: up, offset: subject.anchor.height }),
    anchor: (vp) => levelAnchor(vp, subject.anchor.box, subject.anchor.position, up),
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

let nextOfferingGeneration = 0;

/** The nodes that offer nothing, read each frame: what the gesture moves, and what its view does not draw as itself. The
 *  same list while neither changes, so what is worked out from it can be kept. */
function offeringOf<TData, TLayer extends string>({ req, world, viewId, layerIsPainted }: Session3dInputs<TData, TLayer>): () => Offering {
  const own = req.exclude ?? req.ids ?? [];
  const visibility = layerIsPainted
    ? createSnapDetail({ scene: world.scene as never, lod: () => lodStateOf(world, viewId), layerIsPainted })
    : undefined;
  let last: { lod: LodState; generation: number | undefined; version: number; visibility: number | undefined; offering: Offering } | null = null;
  return () => {
    const lod = lodStateOf(world, viewId);
    const detail = visibility?.();
    if (!lod) return { exclude: own, ...detail };
    const generation = lod.generation?.();
    const version = world.scene.getVersion();
    const sameLod = last?.lod === lod && generation !== undefined && last.generation === generation;
    const sameVisibility = last?.visibility === detail?.drawnGeneration;
    if (sameLod && sameVisibility && last?.version === version) return last.offering;
    const folded = Array.from(foldedIn(world.scene, lod), ([id]) => id);
    const previous = last?.offering.exclude;
    const sameExcluded = previous?.length === own.length + folded.length
      && folded.every((id, i) => id === previous[own.length + i]);
    const offering: Offering = {
      exclude: sameExcluded ? previous : folded.length > 0 ? [...own, ...folded] : own,
      drawnAs: detail?.drawnAs ?? drawnAsIn(world.scene as never, lod),
      drawnGeneration: generation === undefined ? NaN : sameLod && sameExcluded && sameVisibility ? last!.offering.drawnGeneration! : ++nextOfferingGeneration,
    };
    last = { lod, generation, version, visibility: detail?.drawnGeneration, offering };
    return offering;
  };
}

/** The same depth interval the level drag uses, including a drag that began beyond the far plane. */
function snapDepthOf(vp: Viewport3d, drag: LevelDrag, lens: Lens3d): (probe: Vec3, delta: Vec3) => boolean {
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  const { near, far } = vp.camera;
  const limit = lerp(near, far, drag.reach) * (1 + 1e-9);
  const inDragDepth = (at: Vec3): boolean => {
    const depth = dot(sub(at, eye), forward);
    return depth >= near && depth <= limit;
  };
  const inProbeDepth = drag.reach > 1 && Number.isFinite(drag.reach)
    ? inDragDepth : (at: Vec3) => inDepth(transformPoint4(lens.viewProjection, at));
  return (probe, delta) => inDragDepth(add(drag.from, delta)) && inProbeDepth(add(probe, delta));
}

/** What `sources` offer around where the input holds the move, `held`, as the resolver measures reach from there. */
function candidatesOf<TData, TLayer extends string>(
  inputs: Session3dInputs<TData, TLayer>, offering: Offering, sources: readonly SnapSource<Vec3>[], probes: readonly SnapProbeAt<Vec3>[],
  held: Vec3, lens: Lens3d, origin: Vec3 | null, input: Flat, depth: (probe: Vec3, delta: Vec3) => boolean,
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
  return found.filter((c) => c.required || !parallel(c.locus, input)).map((c) => {
    if (c.required) return c;
    const probe = probeAt.get(c.probe)!;
    return { ...c, holds: (delta) => c.holds?.(delta) !== false && depth(probe, delta) };
  });
}

/** Whether `locus` is a plane every direction of `input` runs along: the
 *  gesture's own plane or one parallel to it, which the move alone meets or
 *  misses — for a level move, the planes height alone decides. */
function parallel(locus: Flat, input: Flat): boolean {
  if (locus.dirs.length !== 2) return false;
  const n = cross(vec3Of(locus.dirs[0]!), vec3Of(locus.dirs[1]!));
  return input.dirs.every((d) => Math.abs(dot(n, vec3Of(d))) <= 1e-9 * len(n) * len(vec3Of(d)));
}
