import { describe, expect, it, vi } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, lastTransform, layerAffordance } from '@weasel-js/core';
import type { InvocationCtx, NodeId, OngoingInvoker } from '@weasel-js/routing';
import { setPose } from '@weasel-js/core/ops';
import { transformSelection, type SelectionTransform } from '@weasel-js/editing';
import { createOperandList, createSnapOutcomeStore, type LayoutStrategy, type SnapDep } from '@weasel-js/core/engine';
import type { Point } from '@weasel-js/geom';
import { add, scale, type Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { createPoseDescriptor, createSnap3dDep } from '../world/deps';
import { pose3, type Pose3 } from '../projection/pose3';
import { projectPoint, type Viewport3d } from '../projection/project';
import { subjectOf } from '../snap/probes3d';
import { alignPlaneSource, groundGridSource } from '../snap/sources';
import type { Scene3d, World3d } from '../world/world';
import { AXIS_DIRECTIONS, axisHandleAt, type AxisHandle, type WorldAxis } from './handles';
import { axisOfHit, createAxisMove } from './action';

type W = World3d<object, 'solids'>;
const KEYS = { alt: false, ctrl: false, meta: false, shift: false };
const Z_UP: Vec3 = { x: 0, y: 0, z: 1 };

function rig(
  poses: readonly Pose3[], up?: Vec3,
  camera = createCamera({ distance: 12, pitch: 0.45, yaw: 0.6, target: { x: 0, y: 0, z: 0 } }),
  pane: { width: number; height: number; lengthPx?: number } = { width: 800, height: 600 },
) {
  const { width, height, lengthPx } = pane;
  const vp: Viewport3d = { camera, width, height };
  const scene: Scene3d<object, 'solids'> = createScene<object, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: poses.map((pose) => ({ kind: 'mark' as const, layer: 'solids' as const, pose, data: {} })),
  });
  const world: W = { scene, viewport: () => vp, ...(up ? { up } : {}) };
  const ids = [...scene.renderOrder()] as NodeId[];
  let selected: NodeId[] = [ids[0]!];
  const selection = { get: () => selected, set: (next: NodeId[]) => { selected = next; } };
  const move = createAxisMove(world, { selection, ...(lengthPx ? { lengthPx } : {}) });
  return { world, ids, move, selection, vp: { ...vp, ...(up ? { up } : {}) } };
}

type Rig = ReturnType<typeof rig>;

/** Press the middle of `axis`'s shaft and drag so the point under it goes `by` world units along the axis. */
function dragAlong(r: Rig, axis: WorldAxis, by: number, deps: Record<string, unknown> = {}): void {
  const handle = r.move.handles(r.vp).find((h) => h.axis === axis)!;
  const press = { x: (handle.from.x + handle.to.x) / 2, y: (handle.from.y + handle.to.y) / 2 };
  expect(axisOfHit(r.move.handleAt(press))).toBe(axis);
  const center = centerOf(r);
  const a = projectPoint(center, r.vp)!;
  const b = projectPoint(add(center, scale(AXIS_DIRECTIONS[axis], by)), r.vp)!;
  dragFrom(r, press, { x: press.x + b.x - a.x, y: press.y + b.y - a.y }, deps);
}

/** The middle of the selection's box, where its handles are drawn. */
function centerOf(r: Rig): Vec3 {
  const { box } = subjectOf(r.world, r.selection.get(), r.world.up ?? { x: 0, y: 1, z: 0 })!;
  return scale(add(box.min, box.max), 0.5);
}

function dragFrom(r: Rig, press: Point, to: Point, deps: Record<string, unknown> = {}): void {
  const hit = r.move.handleAt(press);
  const all = {
    operands: r.selection, scene: r.world.scene, poseDescriptor: createPoseDescriptor(r.world), ...deps,
  };
  const ctx = (p: { x: number; y: number }) => ({
    world: p, screen: p, modifiers: KEYS, deps: all,
    drag: { start: press, current: p, delta: { x: p.x - press.x, y: p.y - press.y }, affordance: hit ?? undefined },
  }) as unknown as InvocationCtx;
  const running = (r.move.action.invoker as OngoingInvoker).start(ctx(press), undefined);
  running.onMove!(ctx(to));
  running.onEnd!(ctx(to), 'commit');
}

const positionOf = (r: Rig) => r.world.scene.get(r.ids[0]!)!.pose.position;

describe('axis handles', () => {
  it('lays out an arrow per axis, the up axis standing upright on screen', () => {
    for (const up of [undefined, Z_UP]) {
      const r = rig([pose3({ x: 0, y: 0, z: 0 })], up);
      const handles = r.move.handles(r.vp);
      expect(handles.map((h) => h.axis)).toEqual(['x', 'y', 'z']);
      const upright = handles.find((h) => h.axis === (up ? 'z' : 'y'))!;
      expect(upright.head[0].y).toBeLessThan(upright.from.y - 40);
      expect(Math.abs(upright.head[0].x - upright.from.x)).toBeLessThan(1e-6);
    }
  });

  it('claims a press on a handle exclusively, and nothing off them', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })]);
    const tip = r.move.handles(r.vp).find((h) => h.axis === 'x')!.head[0];
    expect(r.move.handleAt(tip)).toMatchObject({ kind: 'move3d.axis:x', strength: 'exclusive', targetIds: [r.ids[0]] });
    expect(r.move.handleAt({ x: tip.x + 200, y: tip.y + 200 })).toBeNull();
  });

  it('takes a press just outside a wide head', () => {
    const wide: AxisHandle = {
      axis: 'x', from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, color: '',
      head: [{ x: 80, y: 0 }, { x: 50, y: 12 }, { x: 50, y: -12 }],
    };
    expect(axisHandleAt([wide], { x: 49, y: 13 })).toBe(wide);
  });

  it('takes the handle drawn on top where two overlap, and the nearest where neither is painted', () => {
    const arrow = (axis: WorldAxis, y: number, tip = 80): AxisHandle => ({
      axis, from: { x: 0, y }, to: { x: tip - 14, y }, color: '',
      head: [{ x: tip, y }, { x: tip - 14, y: y + 5 }, { x: tip - 14, y: y - 5 }],
    });
    // Drawn on one line, but for rounding.
    const [under, over] = [arrow('x', 0), arrow('z', 1e-13, 78)];
    expect(axisHandleAt([under, over], { x: 40, y: 0 })).toBe(over);
    expect(axisHandleAt([under, over], { x: 40, y: 4 })).toBe(over);
    expect(axisHandleAt([under, over], { x: 79.5, y: 0 })).toBe(under);
    // The top shaft paints a pixel to either side of its line.
    expect(axisHandleAt([under, arrow('z', 0.9)], { x: 40, y: 0 })?.axis).toBe('z');
    expect(axisHandleAt([under, arrow('z', 9)], { x: 40, y: 4 })).toBe(under);
  });

  it('takes the visible axis of two a level camera draws on one line', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })], undefined, createCamera({ yaw: -Math.PI / 4 }));
    const { from, to } = r.move.handles(r.vp).find((h) => h.axis === 'x')!;
    expect(axisOfHit(r.move.handleAt({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }))).toBe('z');
  });

  it('draws no arrow longer than its side-on length, however it is turned toward the camera', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })], undefined, createCamera({ yaw: Math.PI / 4 }));
    for (const h of r.move.handles({ ...r.vp, width: 200, height: 100 })) {
      expect(Math.hypot(h.head[0].x - h.from.x, h.head[0].y - h.from.y)).toBeLessThanOrEqual(80 + 1e-9);
    }
  });

  it('keeps every handle but one down the line of sight at any length', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })], undefined, createCamera({}), { width: 800, height: 600, lengthPx: 10 });
    expect(r.move.handles(r.vp).map((h) => h.axis)).toEqual(['x', 'y']);
    const [tip] = r.move.handles(r.vp)[0]!.head;
    expect(tip.x - 400).toBeCloseTo(10, 9);
  });

  it('draws an axis running toward the camera from just inside the near plane', () => {
    const r = rig([pose3({ x: 0.5, y: 0, z: 10 - 1.00002 })], undefined, createCamera({ near: 1 }), { width: 1200, height: 800 });
    expect(r.move.handles(r.vp).map((h) => h.axis)).toContain('z');
  });

  it('keeps an axis running away short of its vanishing point, where a drag still reaches', () => {
    const r = rig([pose3({ x: 3, y: 0, z: 0 })], undefined, createCamera({ yaw: Math.PI }), { width: 200, height: 50 });
    const away = r.move.handles(r.vp).find((h) => h.axis === 'z')!;
    const [tip] = away.head;
    // +z runs straight away from the eye, so it vanishes at the pane's middle.
    const toVanishing = Math.abs(100 - away.from.x);
    const drawn = Math.abs(tip.x - away.from.x);
    expect(drawn).toBeGreaterThan(1);
    expect(drawn).toBeLessThan(toVanishing);
    dragFrom(r, away.from, tip);
    expect(positionOf(r).z).toBeGreaterThan(1);
  });

  it('has none for a selection beyond the far clip plane', () => {
    const r = rig([pose3({ x: 0, y: 0, z: -20 })], undefined, createCamera({ far: 15 }));
    expect(r.move.handles(r.vp)).toEqual([]);
  });

  it('has none with nothing selected', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })]);
    r.selection.set([]);
    expect(r.move.handles(r.vp)).toEqual([]);
    expect(r.move.handleAt({ x: 400, y: 300 })).toBeNull();
  });
});

describe('the axis move', () => {
  it('drags a node up along each world axis and nothing else moves, as one undo step', () => {
    for (const up of [undefined, Z_UP]) {
      for (const axis of ['x', 'y', 'z'] as const) {
        const r = rig([pose3({ x: 0.25, y: 0.5, z: 0.25 })], up);
        const before = positionOf(r);
        dragAlong(r, axis, 1.3);
        const after = positionOf(r);
        expect(after[axis]).toBeCloseTo(before[axis] + 1.3, 6);
        for (const other of (['x', 'y', 'z'] as const).filter((a) => a !== axis)) expect(after[other]).toBe(before[other]);
        r.world.scene.history.undo();
        expect(positionOf(r)).toEqual(before);
      }
    }
  });

  it('lines a box up with a plane it passes going up, storing the plane exactly', () => {
    // The second box's top is at z = 2; the first's top starts at 1.
    const r = rig([pose3({ x: 0, y: 0, z: 0.5 }), pose3({ x: 3, y: 0, z: 1 }, { x: 1, y: 1, z: 2 })], Z_UP);
    dragAlong(r, 'z', 0.98, { snap: createSnap3dDep(r.world, { sources: [alignPlaneSource(r.world)] }) });
    expect(positionOf(r)).toEqual({ x: 0, y: 0, z: 1.5 });
  });

  it('snaps along the ground to the grid, storing the line exactly', () => {
    const r = rig([pose3({ x: 0.25, y: 0.5, z: 0.25 })]);
    dragAlong(r, 'x', 0.71, { snap: createSnap3dDep(r.world, { sources: [groundGridSource({ world: r.world, step: 0.5 })] }) });
    expect(positionOf(r)).toEqual({ x: 1, y: 0.5, z: 0.25 });
  });

  it('moves the whole selection along the axis together', () => {
    const r = rig([pose3({ x: 0, y: 0.5, z: 0 }), pose3({ x: 2, y: 1.5, z: -1 })]);
    r.selection.set([...r.ids]);
    dragAlong(r, 'y', 0.8);
    const second = r.world.scene.get(r.ids[1]!)!.pose.position;
    expect(positionOf(r).y).toBeCloseTo(1.3, 6);
    expect(second.y).toBeCloseTo(2.3, 6);
    expect(second.x).toBe(2);
    expect(second.z).toBe(-1);
  });

  it('keeps the handle under the pointer when the lead is nearer the camera than the selection’s middle', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 }), pose3({ x: 0, y: 0, z: -10 })], undefined, createCamera({}));
    r.selection.set([...r.ids]);
    const before = r.move.handles(r.vp).find((h) => h.axis === 'x')!;
    const press = { x: (before.from.x + before.to.x) / 2, y: before.from.y };
    dragFrom(r, press, { x: press.x + 20, y: press.y });
    expect(r.move.handles(r.vp).find((h) => h.axis === 'x')!.from.x).toBeCloseTo(before.from.x + 20, 6);
  });

  it('drags along a handle seen off to the side of a camera looking down its axis', () => {
    const r = rig([pose3({ x: 5, y: 0, z: 0 })], undefined, createCamera({}));
    dragAlong(r, 'z', -2);
    expect(positionOf(r).z).toBeCloseTo(-2, 6);
  });

  it('passes over a host snap whose landing is not a 3D one', () => {
    const r = rig([pose3({ x: 0.25, y: 0.5, z: 0.25 })]);
    const store = createSnapOutcomeStore();
    const shownAfterFrame: boolean[] = [];
    let ends = 0;
    const flat: SnapDep = {
      begin: () => {
        const out = store.writer();
        return {
          at: (p) => {
            const marks = [{ kind: 'point' as const, at: p, glyph: 'corner' }];
            out.write(marks, true);
            return { point: p, held: true, marks, landing: { x: 4, y: 5 } };
          },
          angle: (theta) => ({ theta, marks: [] }),
          end() {
            ends++;
            out.end();
          },
        };
      },
    };
    r.world.scene.overrides.subscribe(() => shownAfterFrame.push(store.held() || store.get().length > 0));
    dragAlong(r, 'y', 1.3, { snap: flat });
    expect(positionOf(r)).toEqual({ x: 0.25, y: expect.closeTo(1.8, 6), z: 0.25 });
    // Its guides are down by the time the move previews, and it is ended once.
    expect(shownAfterFrame.length).toBeGreaterThan(0);
    expect(shownAfterFrame).not.toContain(true);
    expect(ends).toBe(1);
  });

  it('runs a host snap through the camera of the view its handles are drawn in', () => {
    const base = rig([pose3({ x: 0.25, y: 0.5, z: 0.25 })]);
    const detail: Viewport3d = { ...base.vp, camera: { ...base.vp.camera, distance: 6 } };
    const world: W = { ...base.world, viewport: (id) => (id === 'detail' ? detail : base.vp) };
    const r = { ...base, world, vp: detail, move: createAxisMove(world, { selection: base.selection, viewId: 'detail' }) };
    dragAlong(r, 'x', 1.3, { snap: createSnap3dDep(world) });
    expect(positionOf(r).x).toBeCloseTo(1.55, 6);
  });

  it('moves what the handles surround, whatever the operands dep names', () => {
    for (const other of [[1], []]) {
      const r = rig([pose3({ x: 0, y: 0, z: 0 }), pose3({ x: 3, y: 0, z: 0 })]);
      dragAlong(r, 'y', 1.3, { operands: createOperandList(other.map((i) => r.ids[i]!)) });
      expect(positionOf(r).y).toBeCloseTo(1.3, 6);
      expect(r.world.scene.get(r.ids[1]!)!.pose.position).toEqual({ x: 3, y: 0, z: 0 });
    }
  });

  it('repeats as the same world move, for Transform Again', () => {
    const r = rig([pose3({ x: 0.25, y: 0.5, z: 0.25 })]);
    dragAlong(r, 'y', 1.3);
    const again = lastTransform(r.world.scene) as SelectionTransform;
    transformSelection({
      operands: r.selection, scene: r.world.scene, poseDescriptor: createPoseDescriptor(r.world),
    }, again, 'Transform Again');
    expect(positionOf(r)).toEqual({ x: expect.closeTo(0.25, 6), y: expect.closeTo(3.1, 6), z: expect.closeTo(0.25, 6) });
  });

  it('declines a drag that did not start on a handle', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })]);
    const ctx = {
      world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: KEYS, deps: {},
      drag: { start: { x: 0, y: 0 }, current: { x: 0, y: 0 }, delta: { x: 0, y: 0 } },
    } as unknown as InvocationCtx;
    expect((r.move.action.invoker as OngoingInvoker).start(ctx, undefined)).toEqual({});
  });
});

describe("the axis move's layer", () => {
  it('draws the handles, and is hit on one as that axis once a canvas makes its claim an affordance', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })]);
    const handle = r.move.handles(r.vp).find((h) => h.axis === 'y')!;
    const press = { x: (handle.from.x + handle.to.x) / 2, y: (handle.from.y + handle.to.y) / 2 };
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const { layer } = r.move;
    expect(layer.draw(undefined, view, { ...r.vp, dpr: 1 }).length).toBe(r.move.handles(r.vp).length);
    const claim = layer.hitTest!(press.x, press.y, undefined, view, r.vp)!;
    const hit = layerAffordance(layer.id, claim);
    expect(axisOfHit(hit)).toBe('y');
    expect(hit.strength).toBe('exclusive');
    expect(layer.hitTest!(-1000, -1000, undefined, view, r.vp)).toBeNull();
  });

  it('neither draws the handles nor takes a press on one where the chrome rules hide them', () => {
    const r = rig([pose3({ x: 0, y: 0, z: 0 })]);
    const tip = r.move.handles(r.vp)[0]!.head[0];
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const { layer } = r.move;
    const hidden = (id: string) => id !== 'selection.axis-handles';
    expect(layer.draw({ getIsVisible: () => hidden }, view, { ...r.vp, dpr: 1 })).toEqual([]);
    expect(layer.hitTest!(tip.x, tip.y, undefined, view, r.vp, hidden)).toBeNull();
    expect(layer.hitTest!(tip.x, tip.y, undefined, view, r.vp)).not.toBeNull();
  });
});

it('keeps an obtuse arrow from taking the pixel just behind its butt cap', () => {
  const from = { x: 0, y: 0 };
  const under: AxisHandle = {
    axis: 'x', from, to: { x: 25, y: 0 }, color: '',
    head: [{ x: 30, y: 0 }, { x: 25, y: 2 }, { x: 25, y: -2 }],
  };
  const over: AxisHandle = {
    axis: 'z', from, to: { x: -15, y: 15 }, color: '',
    head: [{ x: -20, y: 20 }, { x: -16, y: 14 }, { x: -14, y: 16 }],
  };
  expect(axisHandleAt([under, over], { x: 0.75, y: 0 })).toBe(under);
});

it('draws the handle at the depth of the writable sources of a derived selection', () => {
  const ids = ['a', 'b', 'proxy'] as NodeId[];
  const [a, b, proxy] = ids as [NodeId, NodeId, NodeId];
  const r = rig([], undefined, createCamera({ distance: 10 }));
  const scene = createScene<object, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }],
    initial: [
      { id: a, kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: -10 }), data: {} },
      { id: b, kind: 'mark', layer: 'solids', pose: pose3({ x: 2, y: 0, z: -10 }), data: {} },
      { id: proxy, kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {},
        dependsOn: [a, b], derivePose: () => pose3({ x: 0, y: 0, z: 0 }) },
    ],
  });
  const world = { ...r.world, scene };
  r.selection.set([proxy]);
  const move = createAxisMove(world, { selection: r.selection });
  const handle = move.handles(r.vp).find((h) => h.axis === 'x')!;
  expect(handle.from.x).toBeCloseTo(projectPoint({ x: 1, y: 0, z: -10 }, r.vp)!.x, 8);
  const press = { x: (handle.from.x + handle.to.x) / 2, y: handle.from.y };
  dragFrom({ ...r, world, move, ids }, press, { ...press, x: press.x + 20 });
  const next = move.handles(r.vp).find((h) => h.axis === 'x')!;
  expect(next.from.x).toBeCloseTo(handle.from.x + 20, 8);
});

it.each([false, true])('commits an axis translation without layout drops (starts inside: %s)', (inside) => {
  const r = rig([pose3({ x: 0, y: 0, z: 0 })], undefined, createCamera({ distance: 10 }));
  const { scene } = r.world;
  const group = scene.add({ kind: 'group', layer: 'solids', pose: pose3({ x: 2, y: 0, z: 0 }), data: {} });
  const dragged = inside ? scene.add({
    kind: 'mark', layer: 'solids', parent: group, pose: pose3({ x: 0, y: 0, z: 0 }), data: {},
  }) : r.ids[0]!;
  r.selection.set([dragged]);
  const slot = pose3({ x: 2, y: 1, z: 0 });
  const getDropTargets = vi.fn(() => [{ pose: slot, origin: { x: 0, y: 0 } }]);
  const releaseDrop = vi.fn(() => []);
  const reflowPoses = vi.fn(() => new Map());
  const strategy = {
    childPoses: () => new Map(), contains: () => !inside, getDropTargets, releaseDrop, reflowPoses,
    snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
    commitDrop: () => [setPose({ id: dragged, from: scene.get(dragged)!.pose, to: slot, label: 'Drop' })],
  } as unknown as LayoutStrategy<unknown>;
  dragAlong(r, 'x', 2, { layout: { getLayout: (id: string) => id === group ? strategy : null } });
  const node = scene.get(dragged)!;
  expect(node.parent ?? null).toBe(inside ? group : null);
  expect(node.pose.position).toEqual({ x: expect.closeTo(2, 8), y: 0, z: 0 });
  expect(getDropTargets).not.toHaveBeenCalled();
  expect(releaseDrop).not.toHaveBeenCalled();
  expect(reflowPoses).not.toHaveBeenCalled();
});
