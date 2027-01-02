import { describe, expect, it, vi } from 'vitest';
import {
  IDENTITY_POSE_COMPOSITION, createLodState, createScene, reconcileSpecs, createSnapOutcomeStore, type SnapCollect,
  type SnapSource,
} from '@weasel-js/core';
import type { ImmediateInvoker, InvocationCtx, NodeId, OngoingInvoker } from '@weasel-js/routing';
import { add, dot, intersectRayPlane, normalize, pointOnRay, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { createKitSettingsStore } from '@weasel-js/react';
import { MAX_PITCH, cameraBasis, createCamera } from '../orbit/camera';
import { createPoseDescriptor, createSnap3dDep } from '../world/deps';
import { groundAxes } from '../world/ground';
import { createInsert3dDep, type Footprint } from '../world/insert';
import { aabbOfPose, pose3, type Pose3 } from '../projection/pose3';
import { projectPoint, rayAt, type Viewport3d } from '../projection/project';
import type { Scene3d, World3d } from '../world/world';
import { landing3dOf } from './landing';
import { ballReach } from './reach.fixture';
import { alignPlaneSource, boxSnapSource, groundGridSource } from './sources';
import { insertAction, placeAction } from '@weasel-js/editing';

type Point = { x: number; y: number };
type W = World3d<object, 'solids'>;

const FREE = { suspend: false, constrain: false };
const UP: Vec3 = { x: 0, y: 1, z: 0 };

function viewport(camera = createCamera({ distance: 12, pitch: 0.4, yaw: 0.3, target: { x: 1, y: 0.5, z: 0 } })): Viewport3d {
  return { camera, width: 800, height: 600 };
}

function worldOf(poses: readonly Pose3[], vp: Viewport3d = viewport()): { world: W; ids: NodeId[] } {
  const scene: Scene3d<object, 'solids'> = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: poses.map((pose) => ({ kind: 'mark' as const, layer: 'solids' as const, pose, data: {} })),
  });
  return { world: { scene, viewport: () => vp }, ids: [...scene.renderOrder()] };
}

/** Where a screen point lands on the plane `up · p = offset`. */
function cast(vp: Viewport3d, s: Point, offset: number): Vec3 {
  const ray = rayAt(vp, s)!;
  return pointOnRay(ray, intersectRayPlane(ray, UP, offset)!);
}

/** A move of `id` pressed on its box's center, brought to its own height, and the pointer that
 *  asks for the world delta `d` — the delta `translate` makes of it. */
function moveOf(world: W, id: NodeId) {
  const vp = world.viewport();
  const { pose } = world.scene.get(id)!;
  const { min, max } = aabbOfPose(pose);
  const anchor = { x: (min.x + max.x) / 2, y: pose.position.y, z: (min.z + max.z) / 2 };
  const press = projectPoint(anchor, vp)!;
  return {
    press,
    pointerFor(d: Vec3): Point {
      const s = projectPoint(add(anchor, d), vp)!;
      return { x: s.x, y: s.y };
    },
    landed(point: Point): Pose3 {
      const node = world.scene.get(id)!;
      return createPoseDescriptor(world).forNode!(node).translate!(node.pose, point.x - press.x, point.y - press.y);
    },
  };
}

describe('createSnap3dDep: a 3D move', () => {
  it('snaps a corner onto another box\'s corner, and translate lands it exactly', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 3, y: 0.5, z: 0 })]);
    const snap = createSnap3dDep(world, { sources: [boxSnapSource(world)] });
    const move = moveOf(world, ids[0]!);
    const pointer = move.pointerFor({ x: 2.02, y: 0, z: 0.015 });

    // The unsnapped corner is within 5px of the target corner.
    const vp = world.viewport();
    const raw = aabbOfPose(move.landed(pointer));
    const gap = (a: Vec3, b: Vec3) => {
      const [p, q] = [projectPoint(a, vp)!, projectPoint(b, vp)!];
      return Math.hypot(p.x - q.x, p.y - q.y);
    };
    expect(gap(raw.max, { x: 2.5, y: 1, z: 0.5 })).toBeLessThan(5);

    const out = snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press }).at(pointer, FREE);
    expect(out.held).toBe(true);
    const box = aabbOfPose(move.landed(out.point));
    expect(box.max.x).toBeCloseTo(2.5, 6);
    expect(box.max.z).toBeCloseTo(0.5, 6);
    expect(box.min.y).toBeCloseTo(0, 12);
    expect(out.marks).toContainEqual(expect.objectContaining({ kind: 'point', glyph: 'corner' }));
  });

  describe('toward the far plane and the horizon', () => {
    const FAR = 30;
    const shallow = viewport(createCamera({ distance: 12, pitch: 0.15, far: FAR, target: { x: 0, y: 0.5, z: 0 } }));
    const depthOf = (z: number) => Math.cos(0.15) * (12 * Math.cos(0.15) - z) + Math.sin(0.15) * (12 * Math.sin(0.15));
    const sessionPose = (world: W, id: NodeId, press: Point, to: Point, sources: SnapSource<Vec3>[] = []) => {
      const store = createSnapOutcomeStore<Vec3>();
      const out = createSnap3dDep(world, { sources, store }).begin({ gesture: 'move', ids: [id], press }).at(to, FREE);
      const pose = world.scene.get(id)!.pose;
      return {
        out, store,
        pose: createPoseDescriptor(world).translate!(pose, to.x - press.x, to.y - press.y, undefined, out.landing),
      };
    };

    it('lands an unsnapped move where the plain descriptor does, on both sides of each', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      for (const dy of [-40, -60, -75, -90, -120, -200, 60]) {
        const to = { x: move.press.x + 15, y: move.press.y + dy };
        const { pose } = sessionPose(world, ids[0]!, move.press, to);
        const plain = move.landed(to);
        for (const a of ['x', 'y', 'z'] as const) expect(pose.position[a]).toBeCloseTo(plain.position[a], 6);
        expect(depthOf(pose.position.z)).toBeLessThan(FAR + 0.5);
      }
    });

    it('is not caught by a source past the far plane', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      const to = { x: move.press.x, y: move.press.y - 200 };
      const stopped = move.landed(to).position;
      const sourceAt = (z: number): SnapSource<Vec3> => ({
        id: 'wall',
        roles: ['geometry'],
        *collect(q) {
          const p = q.probes.find((it) => it.id === 'center');
          if (p) yield { probe: p.id, locus: { at: { x: 0, y: 0, z }, dirs: [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }] }, mark: { kind: 'line', from: p.at, to: p.at } };
        },
      });
      const near = sessionPose(world, ids[0]!, move.press, to, [sourceAt(stopped.z + 0.05)]);
      expect(near.out.held).toBe(true);
      const past = sessionPose(world, ids[0]!, move.press, to, [sourceAt(stopped.z - 0.05)]);
      expect(past.out.held).toBe(false);
      expect(past.store.get()).toEqual([]);
      expect(past.pose.position.z).toBeCloseTo(stopped.z, 6);
    });

    it('tries another snap when the nearest target would move the anchor past its depth limit', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      const to = { x: move.press.x, y: move.press.y - 200 };
      const stopped = move.landed(to).position;
      const source: SnapSource<Vec3> = {
        id: 'near-side', roles: ['geometry'],
        *collect(q) {
          const probe = q.probes.find(({ id }) => id === 'corner:4')!;
          for (const dz of [-0.02, 0.08]) {
            yield { probe: probe.id, locus: { at: { ...probe.at, z: probe.at.z + dz }, dirs: [] } };
          }
        },
      };
      const { out, pose } = sessionPose(world, ids[0]!, move.press, to, [source]);
      expect(out.held).toBe(true);
      expect(pose.position.z).toBeCloseTo(stopped.z + 0.08, 5);
    });

    it('releases a clipped corner target even when the anchor could reach the landing', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      const stopped = move.landed({ x: move.press.x, y: move.press.y - 200 }).position;
      const pointer = move.pointerFor({ x: 0, y: 0, z: stopped.z + 0.24 });
      const source: SnapSource<Vec3> = {
        id: 'far-corner', roles: ['geometry'],
        *collect(q) {
          const probe = q.probes.find(({ id }) => id === 'corner:0')!;
          yield { probe: probe.id, locus: { at: { ...probe.at, z: probe.at.z + 0.03 }, dirs: [] } };
        },
      };
      expect(sessionPose(world, ids[0]!, move.press, pointer, [source]).out.held).toBe(false);
    });

    it('keeps a required snap past the far plane', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      const to = { x: move.press.x, y: move.press.y - 200 };
      const stopped = move.landed(to).position;
      const at = { ...stopped, z: stopped.z - 0.05 };
      const source: SnapSource<Vec3> = {
        id: 'required', roles: ['geometry'],
        collect: (q) => q.probes.filter(({ id }) => id === 'center')
          .map(({ id }) => ({ probe: id, required: true, locus: { at, dirs: [] } })),
      };
      const { out, pose } = sessionPose(world, ids[0]!, move.press, to, [source]);
      expect(out.held).toBe(true);
      expect(pose.position.z).toBeCloseTo(at.z, 6);
    });

    it('cuts a move held to an angle about an origin off its anchor along its line, at the far plane', () => {
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })], shallow);
      const move = moveOf(world, ids[0]!);
      const about: Vec3 = { x: 3, y: 0.5, z: 0 };
      const session = createSnap3dDep(world, { sources: [] }).begin({
        gesture: 'move', ids: [ids[0]!], press: move.press, origin: projectPoint(about, shallow)!, constrain: { step: Math.PI / 4 },
      });
      const out = session.at({ x: move.press.x - 120, y: move.press.y - 75 }, { suspend: false, constrain: true });
      const { to } = landing3dOf(out.landing)!;
      expect(depthOf(to.z)).toBeCloseTo(FAR, 5);
      const steps = Math.atan2(to.z - about.z, to.x - about.x) / (Math.PI / 4);
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
    });

    it('moves a node already past the far plane as far out as it is', () => {
      // The box reaches back over the far plane, so it still has a screen box.
      const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: -19.5 }, { x: 1, y: 1, z: 4 })], shallow);
      const move = moveOf(world, ids[0]!);
      const to = { x: move.press.x + 60, y: move.press.y };
      const { pose } = sessionPose(world, ids[0]!, move.press, to);
      expect(pose.position.x).toBeGreaterThan(1);
      expect(pose.position.z).toBeCloseTo(-19.5, 6);
    });
  });

  it('snaps min-x to another box\'s min-x plane, at the depth that moves it least on screen', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 0.04, y: 0.5, z: -5 })]);
    const snap = createSnap3dDep(world, { sources: [alignPlaneSource(world)] });
    const move = moveOf(world, ids[0]!);
    const pointer = move.pointerFor({ x: 0.01, y: 0, z: 0.7 });

    const out = snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press }).at(pointer, FREE);
    expect(out.held).toBe(true);
    const snapped = move.landed(out.point);
    const raw = move.landed(pointer);
    expect(aabbOfPose(snapped).min.x).toBeCloseTo(-0.46, 6);
    expect(snapped.position.y).toBe(0.5);
    const vp = world.viewport();
    /** The least any point of the raw box's min-x side moves on screen when its center lands at depth `z`. */
    const least = (z: number) => Math.min(...[-0.5, 0, 0.5].flatMap((dy) => [-0.5, 0, 0.5].map((dz) => {
      const a = projectPoint({ x: aabbOfPose(raw).min.x, y: 0.5 + dy, z: raw.position.z + dz }, vp)!;
      const b = projectPoint({ x: -0.46, y: 0.5 + dy, z: z + dz }, vp)!;
      return Math.hypot(a.x - b.x, a.y - b.y);
    })));
    for (const off of [-0.02, 0.02, raw.position.z - snapped.position.z]) {
      expect(least(snapped.position.z)).toBeLessThan(least(snapped.position.z + off));
    }
  });

  it('still snaps, with nothing NaN, looking straight down', () => {
    const vp = viewport(createCamera({ distance: 12, pitch: MAX_PITCH, target: { x: 1, y: 0.5, z: 0 } }));
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 3, y: 0.5, z: 0 })], vp);
    const snap = createSnap3dDep(world, { sources: [boxSnapSource(world), alignPlaneSource(world), groundGridSource({ world, step: 1 })] });
    const move = moveOf(world, ids[0]!);
    const out = snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press })
      .at(move.pointerFor({ x: 2.02, y: 0, z: 0.015 }), FREE);
    expect(Number.isFinite(out.point.x) && Number.isFinite(out.point.y)).toBe(true);
    expect(out.held).toBe(true);
    expect(aabbOfPose(move.landed(out.point)).max.x).toBeCloseTo(2.5, 6);
  });

  it('never picks a target behind the camera', () => {
    // An unlimited reach: only the projection can rule the target out.
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const at = (target: Vec3): SnapSource<Vec3> => ({
      id: 'probe', roles: ['geometry'], reachPx: Infinity,
      *collect(q) {
        for (const p of q.probes) if (p.id === 'center') yield { probe: p.id, locus: { at: target, dirs: [] } };
      },
    });
    const move = moveOf(world, ids[0]!);
    const run = (target: Vec3) =>
      createSnap3dDep(world, { sources: [at(target)] }).begin({ gesture: 'move', ids: [ids[0]!], press: move.press })
        .at(move.press, FREE);
    // The control: a target as far off in front of the camera is taken.
    expect(run({ x: 0.5, y: 0.5, z: -3 }).held).toBe(true);
    // The eye is near z = 11, looking toward -z.
    const behind = run({ x: 0, y: 0.5, z: 30 });
    expect(behind.held).toBe(false);
    expect(behind.point.x).toBeCloseTo(move.press.x, 9);
    expect(behind.point.y).toBeCloseTo(move.press.y, 9);
  });

  it('holds an insert target just inside the far plane, and never one just past it', () => {
    // A level move's far plane is the one `translate` stops at, which 'is not caught by a source past the far plane' holds.
    const vp = viewport(createCamera({ distance: 12, pitch: 0.3, far: 20 }));
    const { world } = worldOf([], vp);
    const { eye, forward } = cameraBasis(vp.camera);
    const h = { x: forward.x, y: 0, z: forward.z };
    const k = Math.hypot(h.x, h.z);
    // The ground point straight ahead at `depth` along the camera's forward.
    const ahead = (depth: number): Vec3 => {
      const t = (depth + eye.y * forward.y) / ((h.x * forward.x + h.z * forward.z) / k);
      return { x: eye.x + (h.x / k) * t, y: 0, z: eye.z + (h.z / k) * t };
    };
    const press = projectPoint(ahead(15), vp)!;
    const held = (depth: number) => createSnap3dDep(world, { sources: [{
      id: 'probe', roles: ['pointer'], reachPx: Infinity,
      *collect(q) {
        for (const p of q.probes) yield { probe: p.id, locus: { at: ahead(depth), dirs: [] } };
      },
    }] }).begin({ gesture: 'point', press }).at(press, FREE).held;
    expect(held(19.9)).toBe(true);
    expect(held(20.1)).toBe(false);
  });

  it('moves a tall solid whose middle is above the horizon, by translate and a snap session alike', () => {
    const vp = viewport(createCamera({ distance: 10, pitch: 0, target: { x: 0, y: 1, z: 0 } }));
    const { world, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })], vp);
    world.bounds = ({ pose }) => aabbOfPose(pose, { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 6, z: 0.5 } });
    const id = ids[0]!;
    const press = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
    const pointer = projectPoint({ x: 1.02, y: 0, z: 0 }, vp)!;
    const node = world.scene.get(id)!;
    const translate = (p: Point, landing?: unknown) =>
      createPoseDescriptor(world).forNode!(node).translate!(node.pose, p.x - press.x, p.y - press.y, undefined, landing as never).position;
    expect(translate(pointer).x).toBeCloseTo(1.02, 9);

    const session = createSnap3dDep(world, { sources: [groundGridSource({ world, step: 0.5 })] }).begin({ gesture: 'move', ids: [id], press });
    const free = session.at(pointer, { suspend: true, constrain: false });
    expect(translate(free.point).x).toBeCloseTo(translate(free.point, free.landing).x, 9);
    expect(translate(free.point).x).toBeCloseTo(1.02, 9);
    const out = session.at(pointer, FREE);
    expect(out.held).toBe(true);
    expect(translate(out.point).x).toBeCloseTo(1, 6);
    expect(translate(out.point, out.landing).x).toBe(1);
  });

  it.each([1.9, 1.99, 2.01, 6])('drags a solid %s tall at its own depth, its middle by the horizon', (height) => {
    const vp = viewport(createCamera({ distance: 10, pitch: 0, target: { x: 0, y: 1, z: 0 } }));
    const { world, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })], vp);
    world.bounds = ({ pose }) => aabbOfPose(pose, { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: height, z: 0.5 } });
    const press = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
    const pointer = projectPoint({ x: 1, y: 0, z: 0 }, vp)!;
    const node = world.scene.get(ids[0]!)!;
    const moved = createPoseDescriptor(world).forNode!(node).translate!(node.pose, pointer.x - press.x, pointer.y - press.y);
    expect(moved.position.x).toBeCloseTo(1, 9);
    const out = createSnap3dDep(world, { sources: [] }).begin({ gesture: 'move', ids: [ids[0]!], press }).at(pointer, FREE);
    expect(landing3dOf(out.landing)!.to.x).toBeCloseTo(1, 9);
  });

  it('never picks a landing past the far plane, though a target anchored past it may hold one before it', () => {
    const vp = viewport(createCamera({ distance: 10, pitch: 0.3, target: { x: 0, y: 0, z: 0 }, far: 14 }));
    const { world } = worldOf([], vp);
    const run = (locus: { at: number[]; dirs: number[][] }, at: Vec3) => {
      const source: SnapSource<Vec3> = {
        id: 'probe', roles: ['pointer'], reachPx: Infinity,
        *collect(q) {
          for (const p of q.probes) {
            yield { probe: p.id, locus: { at: { x: locus.at[0]!, y: locus.at[1]!, z: locus.at[2]! }, dirs: locus.dirs.map(([x, y, z]) => ({ x: x!, y: y!, z: z! })) } };
          }
        },
      };
      const press = projectPoint(at, vp)!;
      return createSnap3dDep(world, { sources: [source] }).begin({ gesture: 'point', press }).at(press, FREE);
    };
    const probe = { x: 0, y: 0, z: -3 };
    expect(run({ at: [0, 0, -3.5], dirs: [] }, probe).held).toBe(true);
    expect(run({ at: [0, 0, -5], dirs: [] }, probe).held).toBe(false);
    expect(run({ at: [0.2, 0, -60], dirs: [[0, 0, 1]] }, probe).held).toBe(true);
  });

  /** A source offering the subject's center one target. */
  const centerTo = (target: Vec3, id = 'probe', reachPx?: number): SnapSource<Vec3> => ({
    id, roles: ['geometry'], ...(reachPx === undefined ? {} : { reachPx }),
    *collect(q) {
      for (const p of q.probes) if (p.id === 'center') yield { probe: p.id, locus: { at: target, dirs: [] } };
    },
  });

  it('takes its reach from the kit setting targets.snapPx, which reachPx overrides', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const vp = world.viewport();
    const center = projectPoint({ x: 0, y: 0.5, z: 0 }, vp)!;
    // 20px to the right of where the subject's center is drawn.
    const target = cast(vp, { x: center.x + 20, y: center.y }, 0.5);
    const move = moveOf(world, ids[0]!);
    const held = (opts: { kitSettings?: ReturnType<typeof createKitSettingsStore>; reachPx?: number }) =>
      createSnap3dDep(world, { sources: [centerTo(target)], ...opts })
        .begin({ gesture: 'move', ids: [ids[0]!], press: move.press }).at(move.press, FREE).held;
    const wide = createKitSettingsStore({ targets: { snapPx: 30 } });
    expect(held({})).toBe(false);
    expect(held({ kitSettings: wide })).toBe(true);
    expect(held({ kitSettings: wide, reachPx: 8 })).toBe(false);
  });

  it('snaps in a world whose up has no direction, which the camera takes as +y', () => {
    const { world: base, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const world: W = { ...base, up: { x: 0, y: 0, z: 0 } };
    const move = moveOf(world, ids[0]!);
    const out = createSnap3dDep(world, { sources: [centerTo({ x: 0.6, y: 0.5, z: 0 }, 'probe', Infinity)] })
      .begin({ gesture: 'move', ids: [ids[0]!], press: move.press }).at(move.press, FREE);
    expect(out.held).toBe(true);
    expect(move.landed(out.point).position.x).toBeCloseTo(0.6, 6);
  });

  it('omit drops a listed source for that gesture only', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const snap = createSnap3dDep(world, { sources: [centerTo({ x: 0.6, y: 0.5, z: 0 }, 'probe', Infinity)] });
    const move = moveOf(world, ids[0]!);
    const held = (omit?: readonly string[]) =>
      snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press, ...(omit ? { omit } : {}) }).at(move.press, FREE).held;
    expect(held(['probe'])).toBe(false);
    expect(held()).toBe(true);
  });

  it('does not ask a gesture\'s 2D sources, and warns once', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const snap = createSnap3dDep(world);
    const move = moveOf(world, ids[0]!);
    let asked = false;
    const spy: SnapSource = {
      id: 'gesture', roles: ['geometry', 'pointer', 'origin', 'box'],
      collect() { asked = true; return []; },
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const begin = () => snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press, sources: [spy] });
      begin().at(move.press, FREE);
      begin().at(move.press, FREE);
      expect(asked).toBe(false);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]![0]).toMatch(/not asked in a 3D host/);
    } finally {
      warn.mockRestore();
    }
  });

  it('throws when two sources share an id', () => {
    const { world } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const near: Vec3 = { x: 0.1, y: 0.5, z: 0 };
    const far: Vec3 = { x: 0.6, y: 0.5, z: 0 };
    expect(() => createSnap3dDep(world, { sources: [centerTo(near, 'probe', Infinity), centerTo(far, 'probe', Infinity)] }))
      .toThrow(/share the id 'probe'/);
  });

  it('holds a Shift move to the ground axes, and Ctrl suspends the targets', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 3, y: 0.5, z: 0 })]);
    const snap = createSnap3dDep(world, { sources: [boxSnapSource(world)] });
    const move = moveOf(world, ids[0]!);
    const begin = () => snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press, constrain: 'axis' });

    const pulled = move.pointerFor({ x: 1.2, y: 0, z: 0.3 });
    const locked = move.landed(begin().at(pulled, { suspend: false, constrain: true }).point);
    expect(locked.position.z).toBeCloseTo(0, 6);
    // The axis landing minimizes the pointer's screen distance at the drag anchor.
    const vp = world.viewport();
    const gap = (x: number) => {
      const [a, b] = [projectPoint({ x: 1.2, y: 0.5, z: 0.3 }, vp)!, projectPoint({ x, y: 0.5, z: 0 }, vp)!];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    for (const off of [-0.02, 0.02]) expect(gap(locked.position.x)).toBeLessThan(gap(locked.position.x + off));
    // Ctrl drops the targets and leaves it there.
    const free = move.landed(begin().at(pulled, { suspend: true, constrain: true }).point);
    expect(free.position.x).toBeCloseTo(locked.position.x, 9);
    expect(free.position.z).toBeCloseTo(0, 6);

    const near = move.pointerFor({ x: 2.02, y: 0, z: 0.015 });
    const out = begin().at(near, { suspend: true, constrain: false });
    expect(out.held).toBe(false);
    expect(out.marks).toEqual([]);
    expect(move.landed(out.point).position.x).toBeCloseTo(2.02, 6);
  });

  it('says on its store when a snap takes hold and lets go', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 3, y: 0.5, z: 0 })]);
    const store = createSnapOutcomeStore<Vec3>();
    const move = moveOf(world, ids[0]!);
    const session = createSnap3dDep(world, { sources: [boxSnapSource(world)], store })
      .begin({ gesture: 'move', ids: [ids[0]!], press: move.press });
    session.at(move.pointerFor({ x: 2.02, y: 0, z: 0.015 }), FREE);
    expect(store.held()).toBe(true);
    session.at(move.pointerFor({ x: 2.02, y: 0, z: 0.015 }), { suspend: true, constrain: false });
    expect(store.held()).toBe(false);
    session.at(move.pointerFor({ x: 2.02, y: 0, z: 0.015 }), FREE);
    session.end();
    expect(store.held()).toBe(false);
  });

  it('stores the coordinate a Shift move along one ground axis leaves alone exactly', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const move = moveOf(world, ids[0]!);
    const out = createSnap3dDep(world, { sources: [] })
      .begin({ gesture: 'move', ids: [ids[0]!], press: move.press, constrain: 'axis' })
      .at(move.pointerFor({ x: 0.1, y: 0, z: 5 }), { suspend: false, constrain: true });
    const { to } = landing3dOf(out.landing)!;
    expect(to.x).toBe(0);
    expect(to.z).toBeGreaterThan(4);
  });

  it('runs Shift moves and the ground grid along the ground\'s own directions under an oblique up', () => {
    const up: Vec3 = { x: 0.7, y: 0.6, z: 0.39 };
    const { u, v } = groundAxes(up).dirs;
    const parallel = (d: Vec3) => Math.max(Math.abs(dot(normalize(d), u)), Math.abs(dot(normalize(d), v)));
    const { world: base, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })]);
    const world: W = { ...base, up };
    const vp = { ...world.viewport(), up };
    const press = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
    const pointer = projectPoint(add(scale(u, 2), scale(v, 0.2)), vp)!;
    const out = createSnap3dDep(world, { sources: [] })
      .begin({ gesture: 'move', ids: [ids[0]!], press, constrain: 'axis' })
      .at(pointer, { suspend: false, constrain: true });
    const { from, to } = landing3dOf(out.landing)!;
    expect(parallel(sub(to, from))).toBeCloseTo(1, 9);

    const at = add(scale(u, 0.3), scale(v, 0.4));
    const lines = [...groundGridSource({ world, step: 1 }).collect({
      gesture: 'point', probes: [{ id: 'p', at, role: 'pointer' }], delta0: { x: 0, y: 0, z: 0 }, exclude: [], ...ballReach(1),
    })];
    expect(lines).toHaveLength(4);
    for (const { locus } of lines) expect(parallel(locus.dirs[0] as Vec3)).toBeCloseTo(1, 12);
  });

  it('looks for targets around where a Shift move is held to, not the raw pointer', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const target: Vec3 = { x: 1.25, y: 0.5, z: 0 };
    // Offers its target only within reach of the probe, as boxSnapSource does.
    const within: SnapSource<Vec3> = {
      id: 'within', roles: ['geometry'],
      *collect(q) {
        for (const p of q.probes) {
          if (p.id === 'center' && q.inReach(p, target)) {
            yield { probe: p.id, locus: { at: target, dirs: [] } };
          }
        }
      },
    };
    const move = moveOf(world, ids[0]!);
    const out = createSnap3dDep(world, { sources: [within] })
      .begin({ gesture: 'move', ids: [ids[0]!], press: move.press, constrain: 'axis' })
      .at(move.pointerFor({ x: 1.2, y: 0, z: 0.3 }), { suspend: false, constrain: true });
    expect(out.held).toBe(true);
    expect(move.landed(out.point).position.x).toBeCloseTo(1.25, 6);
  });

  it('draws no marks for planes level with the move, which height alone meets', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 0.04, y: 0.5, z: -5 })]);
    const snap = createSnap3dDep(world, { sources: [alignPlaneSource(world)] });
    const move = moveOf(world, ids[0]!);
    const out = snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press })
      .at(move.pointerFor({ x: 0.01, y: 0, z: 0.7 }), FREE);
    expect(out.marks.length).toBeGreaterThan(0);
    // Every mark lies in an x plane: a y plane's would run level, between different xs.
    for (const m of out.marks) {
      if (m.kind !== 'line') throw new Error(`unexpected ${m.kind} mark`);
      expect(m.from.x).toBeCloseTo(m.to.x, 9);
    }
  });

  it('lands a move exactly with the world upside down', () => {
    const vp = viewport();
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 3, y: 0.5, z: 0 })], vp);
    const flipped: W = { ...world, up: { x: 0, y: -1, z: 0 } };
    const snap = createSnap3dDep(flipped, { sources: [boxSnapSource(flipped)] });
    const move = moveOf(flipped, ids[0]!);
    const out = snap.begin({ gesture: 'move', ids: [ids[0]!], press: move.press })
      .at(move.pointerFor({ x: 2.02, y: 0, z: 0.015 }), FREE);
    expect(out.held).toBe(true);
    const box = aabbOfPose(move.landed(out.point));
    expect(box.max.x).toBeCloseTo(2.5, 6);
    expect(box.max.z).toBeCloseTo(0.5, 6);
    expect(box.min.y).toBeCloseTo(0, 12);
  });
});

describe('createSnap3dDep: a move along a line its camera looks down', () => {
  // The default camera looks down -z at the origin, so a z axis through the origin runs along its line of sight.
  const headOn = createCamera({});
  const oblique = createCamera({ distance: 12, pitch: 0.4, yaw: 0.3 });
  const along = [0, 0, 1];
  const onAxis: SnapSource<Vec3> = {
    id: 'probe', roles: ['geometry'], reachPx: Infinity,
    *collect(q) {
      for (const p of q.probes) if (p.id === 'center') yield { probe: p.id, locus: { at: { x: 0, y: 0, z: 0.3 }, dirs: [] } };
    },
  };
  const setUp = () => {
    let camera = oblique;
    const { world: base, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })]);
    const world: W = { ...base, viewport: () => ({ camera, width: 800, height: 600 }) };
    const press = projectPoint({ x: 0, y: 0, z: 0 }, world.viewport())!;
    const session = createSnap3dDep(world, { sources: [onAxis] }).begin({ gesture: 'move', ids: [ids[0]!], press, along });
    return { press, session, look: (next: typeof camera) => { camera = next; } };
  };

  it('stays where it began, as a 3D landing, before any cast meets a plane', () => {
    const { press, session, look } = setUp();
    look(headOn);
    const out = session.at({ x: press.x + 40, y: press.y }, FREE);
    expect(out.point).toEqual(press);
    expect(landing3dOf(out.landing)).toEqual({ from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 } });
  });

  it('keeps its last landing, but not its snap, once a cast meets no plane', () => {
    const { press, session, look } = setUp();
    const snapped = session.at(press, FREE);
    expect(snapped.held).toBe(true);
    look(headOn);
    const out = session.at({ x: press.x + 40, y: press.y }, FREE);
    expect(out).toMatchObject({ point: snapped.point, landing: snapped.landing, held: false, marks: [] });
  });
});

describe('createSnap3dDep: a point gesture', () => {
  it('trails, once it reaches the ground from above the horizon, where a point placed there lands', () => {
    const { world } = worldOf([], viewport(createCamera({ distance: 12, pitch: 0.2 })));
    const vp = world.viewport();
    const dep = createSnap3dDep(world, { sources: [groundGridSource({ world, step: 1 })] });
    const sky = { x: 400, y: 5 };
    expect(rayAt(vp, sky)!.direction.y).toBeGreaterThan(0);
    const at = projectPoint({ x: 1.3, y: 0, z: 0.8 }, vp)!;
    for (const [origin, constrain] of [
      [undefined, false], [projectPoint({ x: -2, y: 0, z: 1 }, vp)!, false], [projectPoint({ x: -2, y: 0, z: 1 }, vp)!, true],
    ] as const) {
      const mods = { suspend: false, constrain };
      const begin = (press: Point) => dep.begin({ gesture: 'point', press, constrain: { step: Math.PI / 6 }, ...(origin ? { origin } : {}) });
      const trail = begin(sky);
      expect(trail.at(sky, mods)).toMatchObject({ point: sky, held: false });
      const out = trail.at(at, mods);
      const placed = begin(at).at(at, mods);
      expect(out.held).toBe(true);
      expect(out).toEqual(placed);
    }
  });

  it('holds no axis for a press with no point on the ground', () => {
    const { world } = worldOf([], viewport(createCamera({ distance: 12, pitch: 0.2 })));
    const at = projectPoint({ x: 1.3, y: 0, z: 0.8 }, world.viewport())!;
    const run = (constrain: boolean) => createSnap3dDep(world, { sources: [groundGridSource({ world, step: 1 })] })
      .begin({ gesture: 'point', press: { x: 400, y: 5 }, constrain: 'axis' }).at(at, { suspend: false, constrain });
    expect(run(false).held).toBe(true);
    expect(run(true)).toEqual(run(false));
  });

  it('lands a constrained point where it does with nothing to snap to while snapping is suspended', () => {
    const { world } = worldOf([], viewport(createCamera({ distance: 12, pitch: 0.2, yaw: 0.7 })));
    const press = { x: 400, y: 350 };
    for (const constrain of ['axis', { step: 0.3 }] as const) {
      const land = (suspend: boolean) => createSnap3dDep(world, { sources: [] })
        .begin({ gesture: 'point', press, constrain }).at({ x: 520, y: 390 }, { suspend, constrain: true }).point;
      expect(land(true)).toEqual(land(false));
    }
  });
});

describe('createSnap3dDep: a required plane the gesture runs along', () => {
  const ground = (required: boolean): SnapSource<Vec3> => ({
    id: 'ground', roles: ['pointer'], reachPx: Infinity,
    *collect(q) {
      for (const p of q.probes) {
        yield {
          probe: p.id, required, locus: { at: { x: 0, y: 0, z: 0 }, dirs: [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }] },
          mark: { kind: 'point', at: p.at, glyph: 'center' },
        };
      }
    },
  });
  const corner: SnapSource<Vec3> = {
    id: 'corner', roles: ['pointer'],
    *collect(q) {
      const at = { x: 1, y: 0, z: 1 };
      for (const p of q.probes) yield { probe: p.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'corner' } };
    },
  };

  it.each([[true, ['center', 'corner']], [false, ['corner']]])('is met, with its mark, only when required: %s', (required, glyphs) => {
    const { world } = worldOf([]);
    const press = projectPoint({ x: 1.01, y: 0, z: 1.01 }, world.viewport())!;
    const out = createSnap3dDep(world, { sources: [ground(required), corner] }).begin({ gesture: 'point', press }).at(press, FREE);
    expect(out.marks.map((m) => m.kind === 'point' && m.glyph)).toEqual(glyphs);
    expect(cast(world.viewport(), out.point, 0).x).toBeCloseTo(1, 6);
  });
});

it('can snap to perpendicular rails after six zero-thickness parallels', () => {
  const rails = Array.from({ length: 6 }, (_, i) =>
    pose3({ x: 2, y: 0, z: 0.01 * (i + 1) }, { x: 8, y: 0, z: 0 }));
  rails.push(pose3({ x: 0.2, y: 0, z: 2 }, { x: 0, y: 0, z: 8 }));
  const { world } = worldOf(rails);
  const vp = world.viewport();
  const press = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
  const out = createSnap3dDep(world, { sources: [boxSnapSource(world)], reachPx: 20 })
    .begin({ gesture: 'point', press }).at(press, FREE);
  const at = cast(vp, out.point, 0);
  expect(at.x).toBeCloseTo(0.2, 6);
  const rail = Math.round(at.z * 100);
  expect(rail).toBeGreaterThanOrEqual(1);
  expect(rail).toBeLessThanOrEqual(6);
  expect(at.z).toBeCloseTo(rail / 100, 6);
});

it('reads a view layer gate during a gesture even when the view has no LOD record', () => {
  const { world, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })]);
  const box = boxSnapSource(world);
  const seen: { generation: number | undefined; count: number }[] = [];
  const source: SnapSource<Vec3> = {
    ...box,
    collect(q) {
      const candidates = [...box.collect(q)];
      seen.push({ generation: q.drawnGeneration, count: candidates.length });
      return candidates;
    },
  };
  let paint = false;
  const layerIsPainted = () => paint;
  const press = projectPoint({ x: 0, y: 0, z: 0 }, world.viewport())!;
  const session = createSnap3dDep(world, { sources: [source], reachPx: 100 }).begin({ gesture: 'point', press, layerIsPainted });
  session.at(press, FREE);
  session.at(press, FREE);
  paint = true;
  session.at(press, FREE);
  expect(ids).toHaveLength(1);
  expect(seen[0]!.count).toBe(0);
  expect(seen[1]).toEqual(seen[0]);
  expect(seen[2]!.count).toBeGreaterThan(0);
  expect(seen[2]!.generation).not.toBe(seen[0]!.generation);
});

describe('createSnap3dDep: a world whose level-of-detail record is replaced', () => {
  it('refreshes exclusions when a group starts consuming children without a new LOD record', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const spec = { kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {} } as const;
    const group = world.scene.add(spec);
    const before = { ...spec, id: group };
    const lod = createLodState();
    const walk = lod.begin('w');
    walk.record(group, { rung: 'box', skip: true });
    walk.end();
    world.lod = lod;
    const told: SnapCollect<Vec3>[] = [];
    const spy: SnapSource<Vec3> = { id: 'spy', roles: ['geometry'], collect(q) { told.push(q); return []; } };
    const move = moveOf(world, ids[0]!);
    const session = createSnap3dDep(world, { sources: [spy] }).begin({ gesture: 'move', ids: [ids[0]!], press: move.press });
    session.at(move.press, FREE);
    world.scene.setPose(group, pose3({ x: 1, y: 0, z: 0 }));
    session.at(move.press, FREE);
    reconcileSpecs(world.scene, [before], [{ ...before, consumesChildren: true }]);
    session.at(move.press, FREE);
    expect(told[0]!.exclude).toEqual([ids[0], group]);
    expect(told[1]!.exclude).toBe(told[0]!.exclude);
    expect(told[2]!.exclude).toEqual([ids[0]]);
  });

  it('offers sources what the new record drew, though both have finished one walk', () => {
    const { world, ids } = worldOf([pose3({ x: 0, y: 0.5, z: 0 })]);
    const pile = () => {
      const group = world.scene.add({ kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {} });
      const child = world.scene.add({ kind: 'mark', layer: 'solids', parent: group, pose: pose3({ x: 3, y: 0.5, z: 0 }), data: {} });
      const lod = createLodState();
      const walk = lod.begin('w');
      walk.record(group, { rung: 'box', skip: true });
      walk.end();
      return { group, child, lod };
    };
    const [a, b] = [pile(), pile()];
    const told: SnapCollect<Vec3>[] = [];
    const spy: SnapSource<Vec3> = { id: 'spy', roles: ['geometry'], collect(q) { told.push(q); return []; } };
    const move = moveOf(world, ids[0]!);
    const session = createSnap3dDep(world, { sources: [spy] }).begin({ gesture: 'move', ids: [ids[0]!], press: move.press });
    for (const { lod } of [a, b]) {
      world.lod = lod;
      session.at(move.press, FREE);
    }
    expect(told.map((q) => q.exclude)).toEqual([[ids[0], a.group], [ids[0], b.group]]);
    expect(told.map((q) => [q.drawnAs!(a.child), q.drawnAs!(b.child)])).toEqual([[null, 'full'], ['full', null]]);
    expect(told[0]!.drawnGeneration).not.toBe(told[1]!.drawnGeneration);
  });
});

describe('createSnap3dDep: a 3D insert', () => {
  it('mints a footprint whose corners are the ground grid points the drag snapped to', () => {
    const { world } = worldOf([]);
    const vp = world.viewport();
    let minted: Footprint | null = null;
    const deps = {
      insert: createInsert3dDep({ world, mint: (f) => { minted = f; return 'n' as NodeId; } }),
      snap: createSnap3dDep(world, { sources: [groundGridSource({ world, step: 1 })] }),
    };
    const ctx = (p: Vec3): InvocationCtx => {
      const s = projectPoint(p, vp)!;
      return { world: s, screen: s, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps };
    };
    const handle = (insertAction.invoker as OngoingInvoker).start(ctx({ x: 1.3, y: 0, z: -0.8 }), undefined);
    const end = ctx({ x: 3.2, y: 0, z: 0.7 });
    handle.onMove!(end);
    handle.onEnd!(end, 'commit');
    const f = minted as Footprint | null;
    expect(f).not.toBeNull();
    expect(f!.center.x - f!.width / 2).toBeCloseTo(1, 6);
    expect(f!.center.x + f!.width / 2).toBeCloseTo(3, 6);
    expect(f!.center.z - f!.depth / 2).toBeCloseTo(-1, 6);
    expect(f!.center.z + f!.depth / 2).toBeCloseTo(1, 6);
  });

  it('grows an Alt-drag footprint from the press out to the end', () => {
    const { world } = worldOf([]);
    const vp = world.viewport();
    let minted: Footprint | null = null;
    const deps = {
      insert: createInsert3dDep({ world, mint: (f) => { minted = f; return 'n' as NodeId; } }),
      snap: createSnap3dDep(world),
    };
    const ctx = (p: Vec3): InvocationCtx => {
      const s = projectPoint(p, vp)!;
      return { world: s, screen: s, modifiers: { alt: true, ctrl: false, meta: false, shift: false }, deps };
    };
    const handle = (insertAction.invoker as OngoingInvoker).start(ctx({ x: 1.3, y: 0, z: -0.8 }), undefined);
    const end = ctx({ x: 2.1, y: 0, z: 0.4 });
    handle.onMove!(end);
    handle.onEnd!(end, 'commit');
    const f = minted as Footprint | null;
    expect(f!.center.x).toBeCloseTo(1.3, 6);
    expect(f!.center.z).toBeCloseTo(-0.8, 6);
    expect(f!.center.x + f!.width / 2).toBeCloseTo(2.1, 6);
    expect(f!.center.z + f!.depth / 2).toBeCloseTo(0.4, 6);
  });

  it('centers a click-placed footprint on the ground grid point the click snapped to', () => {
    const { world } = worldOf([]);
    const vp = world.viewport();
    let minted: Footprint | null = null;
    const deps = {
      insert: createInsert3dDep({ world, mint: (f) => { minted = f; return 'n' as NodeId; } }),
      snap: createSnap3dDep(world, { sources: [groundGridSource({ world, step: 1 })] }),
    };
    const click = projectPoint({ x: 1.3, y: 0, z: -0.8 }, vp)!;
    (placeAction.invoker as ImmediateInvoker).run(deps as never, {
      kind: 'rect', size: { width: 40, height: 30 }, world: { x: click.x, y: click.y },
    });
    const f = minted as Footprint | null;
    expect(f).not.toBeNull();
    expect(f!.center.x).toBeCloseTo(1, 6);
    expect(f!.center.z).toBeCloseTo(-1, 6);
  });

  it('snaps an insert onto a box corner on the ground ahead of the grid', () => {
    const { world } = worldOf([pose3({ x: 0.3, y: 0.5, z: 0.3 })]);
    const vp = world.viewport();
    const snap = createSnap3dDep(world, { sources: [boxSnapSource(world), groundGridSource({ world, step: 1 })] });
    const press = projectPoint({ x: 0.81, y: 0, z: 0.79 }, vp)!;
    const ground = cast(vp, snap.begin({ gesture: 'point', press }).at(press, FREE).point, 0);
    expect(ground.x).toBeCloseTo(0.8, 6);
    expect(ground.z).toBeCloseTo(0.8, 6);
  });

  it('tells its sources the container an insert lands in', () => {
    const { world } = worldOf([]);
    const told: Array<string | undefined> = [];
    const spy: SnapSource<Vec3> = { id: 'spy', roles: ['pointer'], collect(q) { told.push(q.parent); return []; } };
    const snap = createSnap3dDep(world, { sources: [spy] });
    const press = projectPoint({ x: 0, y: 0, z: 0 }, world.viewport())!;
    snap.begin({ gesture: 'point', press, parent: 'g' }).at(press, FREE);
    expect(told).toEqual(['g']);
  });
});

it.each([9.5, -15])('drags a nested group with its origin at z = %s from its visible child', (z) => {
  const vp = viewport(createCamera({ distance: 10, near: 1, far: 20, target: { x: 0, y: 2, z: 0 } }));
  const parent = 'parent' as NodeId;
  const nested = 'nested' as NodeId;
  const pose = pose3({ x: 0, y: 0, z });
  const scene = createScene<object, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }],
    initial: [
      { id: parent, kind: 'group', layer: 'solids', pose, data: {} },
      { id: nested, parent, kind: 'group', layer: 'solids', pose, data: {} },
      { parent: nested, kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {} },
    ],
  });
  const world: W = { scene, viewport: () => vp };
  const press = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
  const pointer = projectPoint({ x: 1, y: 0, z: 0 }, vp)!;
  const node = scene.get(parent)!;
  const descriptor = createPoseDescriptor(world).forNode!(node);
  expect(descriptor.translate!(pose, pointer.x - press.x, 0).position.x).toBeCloseTo(1, 8);
  const out = createSnap3dDep(world, { sources: [] }).begin({ gesture: 'move', ids: [parent], press }).at(pointer, FREE);
  expect(landing3dOf(out.landing)?.to).toEqual({ x: expect.closeTo(1, 8), y: 0, z });
});

it('starts a snap move at the visible level section of an off-center box', () => {
  const vp = viewport(createCamera({ distance: 0.75, near: 1, far: 10 }));
  const { world, ids } = worldOf([pose3({ x: 0, y: 1, z: 0 })], vp);
  world.bounds = () => ({ min: { x: -0.5, y: -1, z: -0.5 }, max: { x: 0.5, y: 1, z: 0.5 } });
  const press = { x: 400, y: 100 };
  const out = createSnap3dDep(world).begin({ gesture: 'move', ids, press }).at({ ...press, x: 440 }, FREE);
  expect(landing3dOf(out.landing)?.to.x).toBeGreaterThan(0);
});

it('keeps an axis-held drag on its axis as it reaches the near plane', () => {
  const vp = viewport(createCamera({ distance: 5, pitch: 0.4, yaw: Math.PI / 4, near: 1, far: 20 }));
  const { world, ids } = worldOf([pose3({ x: 0, y: 0, z: 0 })], vp);
  const move = moveOf(world, ids[0]!);
  const pointer = move.pointerFor({ x: -2.5, y: 0, z: 8 });
  const out = createSnap3dDep(world).begin({ gesture: 'move', ids, press: move.press, constrain: 'axis' })
    .at(pointer, { suspend: false, constrain: true });
  const landing = landing3dOf(out.landing)!;
  expect(landing.to.x).toBe(0);
  const { eye, forward } = cameraBasis(vp.camera);
  expect(dot(sub(landing.to, eye), forward)).toBeCloseTo(1, 6);
});
