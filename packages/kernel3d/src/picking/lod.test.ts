import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createLodState, createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { multiply, transformPoint, type Aabb, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import { cameraView, createCamera } from '../orbit/camera';
import { createAreaSelect3dDep, createNodeAtPoint3dDep, createPickNearest, createSnap3dDep, screenBoxOf } from '../world/deps';
import { drawnNodes3d, pixelsPerUnitAt, pixelsPerUnitThrough } from './lod';
import { aabbOfPose, pose3, type Pose3 } from '../projection/pose3';
import { projectPoint, type Viewport3d } from '../projection/project';
import { alignPlaneSource } from '../snap/sources';
import type { World3d } from '../world/world';

const boxAt = (c: Vec3, half = 0.5): Aabb => ({
  min: { x: c.x - half, y: c.y - half, z: c.z - half }, max: { x: c.x + half, y: c.y + half, z: c.z + half },
});
const pane = (distance: number, pitch = 0): Viewport3d => ({ camera: createCamera({ distance, pitch }), width: 800, height: 600 });

describe('pixelsPerUnitAt', () => {
  it('is the focal length in pixels over the depth of the box’s nearest point', () => {
    // The eye stands 10 up z; the box's front face is at z = 0.5.
    const focal = 300 / Math.tan(Math.PI / 8);
    expect(pixelsPerUnitAt(pane(10), boxAt({ x: 0, y: 0, z: 0 }))).toBeCloseTo(focal / 9.5, 6);
    expect(pixelsPerUnitAt(pane(10), boxAt({ x: 3, y: -2, z: -10 }))).toBeCloseTo(focal / 19.5, 6);
    expect(pixelsPerUnitAt(pane(10), boxAt({ x: 0, y: 0, z: 0 }), 2)).toBeCloseTo((2 * focal) / 9.5, 6);
  });

  it('agrees with where the camera draws a unit at that depth', () => {
    const vp = { camera: createCamera({ distance: 7, yaw: 0.6, pitch: 0.5, target: { x: 1, y: 2, z: 3 } }), width: 500, height: 400 };
    const p = { x: 0.3, y: 1.4, z: 2.2 };
    // A unit along the screen's own upward axis, which lies square to the view.
    const view = cameraView(vp.camera);
    const up = { x: view[1]!, y: view[5]!, z: view[9]! };
    const [a, b] = [projectPoint(p, vp)!, projectPoint({ x: p.x + up.x, y: p.y + up.y, z: p.z + up.z }, vp)!];
    expect(pixelsPerUnitAt(vp, { min: p, max: p })).toBeCloseTo(Math.hypot(a.x - b.x, a.y - b.y), 6);
  });

  it('takes a box around the eye, or behind it, as no nearer than the near plane', () => {
    const vp = pane(10);
    const focal = 300 / Math.tan(Math.PI / 8);
    expect(pixelsPerUnitAt(vp, boxAt({ x: 0, y: 0, z: 10 }, 5))).toBeCloseTo(focal / vp.camera.near, 6);
    expect(pixelsPerUnitAt(vp, boxAt({ x: 0, y: 0, z: 40 }))).toBeCloseTo(focal / vp.camera.near, 6);
  });

  it('is the scale of a parallel projection, at any depth', () => {
    // 8 world units up the pane, so 600 px over 8.
    const parallel: Mat4 = [2 / 12, 0, 0, 0, 0, 2 / 8, 0, 0, 0, 0, -2 / 100, 0, 0, 0, -1, 1];
    const vp = multiply(parallel, cameraView(createCamera({ distance: 20, yaw: 0.7, pitch: 0.3 })));
    expect(transformPoint(vp, { x: 0, y: 0, z: 0 }).y).toBeCloseTo(0, 9);
    for (const z of [0, -50, 15, 300]) expect(pixelsPerUnitThrough(vp, boxAt({ x: 1, y: 2, z }), 600, 0.1)).toBeCloseTo(75, 6);
    expect(pixelsPerUnitThrough(vp, boxAt({ x: 0, y: 0, z: 0 }), 600, 0.1, 2)).toBeCloseTo(150, 6);
  });
});

type Layer = 'solids';

/** A pile of two unit solids four apart, in a group drawn as one box below 60 px, beside a lone solid that is not drawn
 *  below 20 px; and the camera's distance, to change. */
function piled() {
  const scene = createScene<object, Layer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }] });
  const at = (x: number) => pose3({ x, y: 0, z: 0 });
  const pile = scene.add({ kind: 'group', layer: 'solids', pose: at(0), data: {}, lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 60 }] });
  const left = scene.add({ kind: 'mark', layer: 'solids', parent: pile, pose: at(-2), data: {} });
  const right = scene.add({ kind: 'mark', layer: 'solids', parent: pile, pose: at(2), data: {} });
  const lone = scene.add({ kind: 'mark', layer: 'solids', pose: at(8), data: {}, lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 20 }] });
  const camera = { distance: 20 };
  const world: World3d<object, Layer> = { scene, viewport: () => pane(camera.distance, 0.5), lod: createLodState() };
  const draw = (distance: number) => {
    camera.distance = distance;
    return drawnNodes3d(world).map((d) => [d.node.id, d.rung]);
  };
  return { scene, world, draw, pile, left, right, lone };
}

const NEAR = 20;
const FAR = 120;

describe('drawnNodes3d', () => {
  it('draws a group as one box around all it holds from afar, and leaves out what is too small to draw', () => {
    const { world, draw, pile, left, right, lone } = piled();
    expect(draw(NEAR)).toEqual([[pile, 'full'], [left, 'full'], [right, 'full'], [lone, 'full']]);
    expect(draw(FAR)).toEqual([[pile, 'box']]);
    const [box] = drawnNodes3d(world);
    expect(box!.box!.min.x).toBeCloseTo(-2.5, 6);
    expect(box!.box!.max.x).toBeCloseTo(2.5, 6);
  });

  it('holds each rung through a dolly parked on a threshold', () => {
    const { draw, pile } = piled();
    // 5 units wide: 60 px at a depth of about 60.
    const rungs = new Set<unknown>();
    draw(NEAR);
    for (let i = 0; i < 20; i++) rungs.add(draw(i % 2 ? 56 : 66).find(([id]) => id === pile)![1]);
    expect(rungs).toEqual(new Set(['full']));
  });

  it('gives each view its own record, and a world with none the rung a size reaches', () => {
    const { world, draw, pile } = piled();
    draw(FAR);
    drawnNodes3d({ ...world, viewport: () => pane(NEAR) }, { viewId: 'inset' });
    expect([world.lod!.rungOf(pile), world.lod!.within!('inset').rungOf(pile)]).toEqual(['box', 'full']);
    const { lod: _lod, ...bare } = world;
    expect(drawnNodes3d(bare).map((d) => d.rung)).toEqual(['box']);
  });

  it('leaves out a hidden node and a layer the view does not draw', () => {
    const { scene, world, draw, left } = piled();
    draw(NEAR);
    scene.setHidden(left, true);
    expect(drawnNodes3d(world).map((d) => d.node.id)).not.toContain(left);
    expect(drawnNodes3d(world, { layerIsPainted: () => false })).toEqual([]);
  });
});

describe('what is hit', () => {
  const on = (world: World3d<object, Layer>, p: Vec3) => projectPoint(p, world.viewport())!;

  it('is a container drawn as one box wherever that box shows, and nothing a view leaves out', () => {
    const { world, draw, pile, left, lone } = piled();
    const nodeAt = createNodeAtPoint3dDep(world);
    const every = createPickNearest(world);
    draw(NEAR);
    expect(nodeAt(on(world, { x: -2, y: 0, z: 0 }))).toBe(left);
    expect(nodeAt(on(world, { x: 0, y: 0, z: 0 }))).toBeNull();
    expect(nodeAt(on(world, { x: 8, y: 0, z: 0 }))).toBe(lone);
    draw(FAR);
    for (const x of [-2, 0, 2]) {
      expect(nodeAt(on(world, { x, y: 0, z: 0 }))).toBe(pile);
      expect(every(on(world, { x, y: 0, z: 0 }))).toEqual([pile]);
    }
    expect(nodeAt(on(world, { x: 8, y: 0, z: 0 }))).toBeNull();
  });

  it('is the container in a marquee', () => {
    const { world, draw, pile, left, right, lone } = piled();
    const area = createAreaSelect3dDep(world, { get: () => [], set: () => {} });
    const all = { x: 0, y: 0, width: 800, height: 600 };
    draw(NEAR);
    expect(area.hitTestArea(all)).toEqual([left, right, lone]);
    draw(FAR);
    expect(area.hitTestArea(all)).toEqual([pile]);
  });

  it('is not snapped to once folded away', () => {
    const { scene, world, draw, left } = piled();
    const moving = scene.add({ kind: 'mark', layer: 'solids', pose: pose3({ x: -2, y: 0, z: 1.05 }), data: {} });
    const seen: (readonly [NodeId[], unknown])[] = [];
    const spy = { id: 'spy', roles: ['box'] as const, *collect(q: { exclude: readonly string[]; drawnAs?(id: string): string | null }) {
      seen.push([[...q.exclude] as NodeId[], q.drawnAs?.(left)]);
    } };
    const snap = createSnap3dDep(world, { sources: [alignPlaneSource(world), spy as never], reachPx: 8 });
    const held = () => {
      const b = screenBoxOf(world, moving, world.viewport())!;
      const press = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const session = snap.begin({ gesture: 'move', ids: [moving], press });
      const out = session.at(press, { suspend: false, constrain: false });
      session.end();
      return out.held;
    };
    draw(NEAR);
    expect(held()).toBe(true);
    expect(seen.at(-1)).toEqual([[moving], 'full']);
    draw(FAR);
    expect(held()).toBe(false);
    expect(seen.at(-1)![1]).toBeNull();
  });
});

describe('a node drawn in place of its children whatever its rung', () => {
  it('is hit and snapped to where it draws, not over the children it consumes', () => {
    const scene = createScene<object, Layer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }] });
    const merged = scene.add({ kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {}, consumesChildren: true });
    scene.add({ kind: 'mark', layer: 'solids', parent: merged, pose: pose3({ x: 5, y: 0, z: 0 }), data: {} });
    const lod = createLodState();
    const walk = lod.begin('w');
    walk.record(merged, { rung: 'plain', skip: true });
    walk.end();
    const world: World3d<object, Layer> = { scene, viewport: () => pane(NEAR), lod, bounds: (n) => aabbOfPose(n.pose) };
    const nodeAt = createNodeAtPoint3dDep(world);
    const on = (x: number) => projectPoint({ x, y: 0, z: 0 }, world.viewport())!;
    expect(nodeAt(on(0))).toBe(merged);
    expect(nodeAt(on(5))).toBeNull();
    expect(nodeAt(on(2.5))).toBeNull();

    const told: (readonly string[])[] = [];
    const spy = { id: 'spy', roles: ['pointer'] as const, collect(q: { exclude: readonly string[] }) { told.push(q.exclude); return []; } };
    const above: World3d<object, Layer> = { ...world, viewport: () => ({ ...pane(NEAR), camera: createCamera({ pitch: 0.5, distance: NEAR }) }) };
    createSnap3dDep(above, { sources: [spy as never] }).begin({ gesture: 'point', press: { x: 400, y: 500 } }).at({ x: 400, y: 500 }, { suspend: false, constrain: false });
    expect(told).toEqual([[]]);
  });
});
