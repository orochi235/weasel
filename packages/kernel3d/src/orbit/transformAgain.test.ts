/** Transform Again in a 3D host: what it repeats is a world displacement, not the same offset on screen. */
import { describe, expect, it } from 'vitest';
import { lastTransform, type InvocationCtx, type NodeId, type OngoingInvoker, type SnapDep } from '@weasel-js/core';
import {
  cloneAction, duplicateAction, moveAction, nudgeRightAction, transformAgainAction,
} from '@weasel-js/editing';
import type { Action, ImmediateInvoker } from '@weasel-js/routing';
import { sub, type Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from './camera';
import { createPoseDescriptor, createSnap3dDep } from '../world/deps';
import type { Viewport3d } from '../projection/project';
import { groundGridSource } from '../snap/sources';
import { boundsOfTestNode, createFramedTestScene, createTestScene, type TestScene } from '../testScene';

const KEYS = { alt: false, ctrl: false, meta: false, shift: false };

function rig(scene: TestScene, selectedAt: readonly NodeId[]) {
  let camera = createCamera({ distance: 12, pitch: 0.4, yaw: 0.3, target: { x: 0, y: 0.5, z: 0 } });
  const viewport = (): Viewport3d => ({ camera, width: 800, height: 600 });
  const world = { scene, viewport, bounds: boundsOfTestNode };
  let selected: NodeId[] = [...selectedAt];
  const operands = { get: () => selected, set: (next: NodeId[]) => { selected = [...next]; } };
  const deps = { operands, scene, poseDescriptor: createPoseDescriptor(world) };
  const at = (id: NodeId): Vec3 => scene.get(id)!.pose.position;
  return {
    world, at,
    selected: () => selected,
    positions: () => selected.map(at),
    turnCamera: () => { camera = createCamera({ distance: 20, pitch: 0.9, yaw: 1.4, target: { x: 0, y: 0.5, z: 0 } }); },
    run: (action: Action) => { (action.invoker as ImmediateInvoker).run(deps as never); },
    drag: (action: Action, by: { x: number; y: number }, extra: { snap?: SnapDep } = {}) => {
      const start = { x: 400, y: 300 };
      const ctx = (d: { x: number; y: number }) => {
        const p = { x: start.x + d.x, y: start.y + d.y };
        return {
          world: p, screen: p, modifiers: KEYS, deps: { ...deps, ...extra }, drag: { start, current: p, delta: d },
        } as unknown as InvocationCtx;
      };
      const running = (action.invoker as OngoingInvoker).start(ctx({ x: 0, y: 0 }), undefined);
      running.onMove!(ctx(by));
      running.onEnd!(ctx(by), 'commit');
    },
  };
}

type Rig = ReturnType<typeof rig>;

const solids = (scene: TestScene, ...at: number[]): NodeId[] => {
  const order = [...scene.renderOrder()] as NodeId[];
  return at.map((i) => order[i]!);
};

function expectSame(a: Vec3, b: Vec3): void {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
  expect(a.z).toBeCloseTo(b.z, 9);
}

/** How far each selected solid sits from `before`, checked to be one displacement for all of them. */
function displacement(r: Rig, before: readonly Vec3[]): Vec3 {
  const moved = r.positions().map((p, i) => sub(p, before[i]!));
  for (const m of moved) expectSame(m, moved[0]!);
  return moved[0]!;
}

/** Transform Again from a camera moved since, which must step by `by` all the same. */
function expectRepeats(r: Rig, by: Vec3): void {
  r.turnCamera();
  for (let i = 0; i < 2; i++) {
    const before = r.positions();
    r.run(transformAgainAction);
    expectSame(displacement(r, before), by);
  }
}

describe('Transform Again in a 3D host', () => {
  it('repeats an Alt-drag clone by the same world displacement', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0));
    const before = r.positions();
    r.drag(cloneAction, { x: 60, y: 25 });
    const by = displacement(r, before);
    expect(Math.hypot(by.x, by.z)).toBeGreaterThan(0.3);
    expect(by.y).toBe(0);
    expectRepeats(r, by);
  });

  it('clones several solids as one body, and repeats that', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0, 2));
    const before = r.positions();
    r.drag(cloneAction, { x: 60, y: 25 });
    expectRepeats(r, displacement(r, before));
  });

  it('lands a snapped clone where the snap put it, exactly', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0));
    const other = createTestScene();
    const twin = rig(other, solids(other, 0));
    const snapFor = (q: Rig) => createSnap3dDep(q.world, { sources: [groundGridSource({ world: q.world, step: 0.5 })] }) as SnapDep;
    r.drag(cloneAction, { x: 60, y: 25 }, { snap: snapFor(r) });
    twin.drag(moveAction, { x: 60, y: 25 }, { snap: snapFor(twin) });
    expect(r.positions()).toEqual(twin.positions());
  });

  it('repeats a duplicate by the same world displacement', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0, 2));
    const before = r.positions();
    r.run(duplicateAction);
    expectRepeats(r, displacement(r, before));
  });

  it('repeats the duplicate it makes with nothing to repeat', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0));
    const before = r.positions();
    r.run(transformAgainAction);
    expectRepeats(r, displacement(r, before));
  });

  it('repeats a duplicate and a drag of the copies as both displacements together', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0, 2));
    const before = r.positions();
    r.run(duplicateAction);
    r.drag(moveAction, { x: 80, y: -30 });
    expect(lastTransform(scene)!.kind).toBe('duplicate');
    expectRepeats(r, displacement(r, before));
  });

  it('folds a drag whose lead is another of the copies', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0, 2));
    const before = r.positions();
    r.run(duplicateAction);
    const [a, b] = r.selected();
    (r.selected() as NodeId[]).splice(0, 2, b!, a!);
    r.drag(moveAction, { x: 80, y: -30 });
    (r.selected() as NodeId[]).splice(0, 2, a!, b!);
    expectRepeats(r, displacement(r, before));
  });

  it('folds a nudge of the copies', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0));
    const before = r.positions();
    r.run(duplicateAction);
    r.run(nudgeRightAction);
    expectRepeats(r, displacement(r, before));
  });

  it('repeats a nudge by the same world displacement', () => {
    const scene = createTestScene();
    const r = rig(scene, solids(scene, 0, 2));
    const before = r.positions();
    r.run(nudgeRightAction);
    expectRepeats(r, displacement(r, before));
  });

  it('repeats a clone inside a turned container as a world displacement', () => {
    const { scene, framed } = createFramedTestScene();
    const r = rig(scene, [framed]);
    const before = r.positions();
    r.drag(cloneAction, { x: 60, y: 25 });
    expectRepeats(r, displacement(r, before));
  });
});
