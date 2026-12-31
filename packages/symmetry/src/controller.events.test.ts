import { describe, expect, it } from 'vitest';
import {
  asNodeId, createScene, deriveParallaxView, fromPlane, planeMap, viewToTransform, worldToScreen,
  RECT_POSE_COMPOSITION, worldPoseOf, scenePoseFrame, type RectPose, type RenderLayer,
} from '@weasel-js/core';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { boundsOfPath, rectPath } from '@weasel-js/geom';
import { createSymmetry } from './controller';
import { symmetryRegistry } from './group';
import { createSymmetryHandleAction } from './handleDrag';
import { VERTICAL_AXIS } from './kinds';

function inFrame() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RECT_POSE_COMPOSITION,
  });
  const sym = createSymmetry(scene as never);
  const frame = scene.add({ kind: 'group', layer: 'main', id: asNodeId('frame'), pose: { x: 0, y: 0, width: 400, height: 400 }, data: {} });
  const group = sym.create({ center: { x: 100, y: 50 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS }, parent: frame });
  scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, sym, frame, group };
}

describe('SymmetryController.subscribe', () => {
  it('hears a scroll of the active group\'s container, which moves the center it reads', () => {
    const { scene, sym, frame, group } = inFrame();
    const before = sym.read(group)!.center;
    let heard = 0;
    const off = sym.subscribe(() => heard++);
    scene.scroll.set(frame, { x: 0, y: 30 });
    expect(sym.read(group)!.center).not.toEqual(before);
    expect(heard).toBe(1);
    off();
    scene.scroll.set(frame, null);
    expect(heard).toBe(1);
  });
});

/** The guide layer `sym`'s contribution registers. */
function guideOf(sym: ReturnType<typeof createSymmetry>): RenderLayer<unknown> {
  let layer: RenderLayer<unknown> | null = null;
  sym.contribution.attach!({ registerLayer: (l: RenderLayer<unknown>) => { layer = l; return () => {}; }, requestRedraw: () => {} } as never, {} as never);
  return layer!;
}

describe('a locked symmetry group', () => {
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const DIMS = { width: 400, height: 400, dpr: 1 };

  it('shows its guide\'s lines but no handle, and takes no press', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 100 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    const layer = guideOf(sym);
    expect(layer.hitTest!(100, 100, undefined, VIEW, DIMS)).not.toBeNull();
    scene.setLocked(group, true);
    expect(layer.hitTest!(100, 100, undefined, VIEW, DIMS)).toBeNull();
    const draws = layer.draw(undefined, VIEW, DIMS);
    expect(draws.length).toBeGreaterThan(0);
    expect(draws.some((d) => d.kind === 'path' && 'fill' in d && d.fill)).toBe(false);
  });

  it('refuses a handle drag started after the lock', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 100 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    scene.setLocked(group, true);
    const p = { x: 100, y: 150 };
    const ctx = {
      world: p, screen: p, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {},
      drag: { start: p, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { handle: 'angle', group } } },
    } as unknown as InvocationCtx;
    const h = (createSymmetryHandleAction(sym).invoker as OngoingInvoker).start(ctx, undefined);
    expect(h.onMove).toBeUndefined();
    expect(h.onEnd).toBeUndefined();
  });
});

describe('the contribution\'s pathSymmetry dep', () => {
  it('leaves a path in no symmetry group to the provider below it', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    const inside = scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const outside = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const lower = { transforms: () => [[-1, 0, 0, 1, 0, 0] as const] };
    const make = sym.contribution.deps!.pathSymmetry as unknown as (below: () => typeof lower) => { transforms(id: string): unknown[] };
    const dep = make(() => lower);
    expect(dep.transforms(outside)).toEqual([[-1, 0, 0, 1, 0, 0]]);
    expect(dep.transforms(inside)).toHaveLength(1);
    expect(dep.transforms(inside)).not.toEqual([[-1, 0, 0, 1, 0, 0]]);
  });
});

describe('a handle drag\'s end', () => {
  const KEYS = { alt: false, ctrl: false, meta: false, shift: false };
  const ctx = (group: string, handle: string, start: { x: number; y: number }, p: { x: number; y: number }) => ({
    world: p, screen: p, modifiers: KEYS, deps: {},
    drag: { start, current: p, delta: { x: p.x - start.x, y: p.y - start.y }, affordance: { payload: { handle, group } } },
  }) as unknown as InvocationCtx;
  const rig = () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RECT_POSE_COMPOSITION });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 100 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    const press = (handle: string, start: { x: number; y: number }, to: { x: number; y: number }) => {
      const h = (createSymmetryHandleAction(sym).invoker as OngoingInvoker).start(ctx(group, handle, start, start), undefined);
      h.onMove!(ctx(group, handle, start, to));
      return Object.assign((reason: 'commit' | 'cancel') => h.onEnd!(ctx(group, handle, start, to), reason), {
        move: (p: { x: number; y: number }) => h.onMove!(ctx(group, handle, start, p)),
      });
    };
    return { scene, sym, group, press };
  };

  it.each([false, true])('keeps an insertion at its shown world position on cancel (returned to start: %s)', (returned) => {
    const { scene, group, press } = rig();
    const end = press('center', { x: 100, y: 100 }, { x: 140, y: 100 });
    const world = { x: 180, y: 120, width: 10, height: 10 };
    const pose = scenePoseFrame(scene as never).localUnder(group, world) as RectPose;
    const child = scene.add({ kind: 'mark', layer: 'main', parent: group, pose, data: {} });
    if (returned) end.move({ x: 100, y: 100 });
    expect(worldPoseOf(scene, child)).toMatchObject(world);
    end('cancel');
    expect(worldPoseOf(scene, child)).toMatchObject(world);
  });

  it('keeps a committed angle when canceling after another preview', () => {
    const { sym, group, press } = rig();
    const end = press('angle', { x: 100, y: 150 }, { x: 150, y: 100 });
    sym.update(group, { spec: { angle: 1 } });
    end.move({ x: 150, y: 120 });
    end('cancel');
    expect(sym.read(group)?.spec.angle).toBe(1);
  });

  it.each(['cancel', 'commit'] as const)('releases the preview when a locked group ends with %s', (reason) => {
    const { scene, sym, group, press } = rig();
    const end = press('angle', { x: 100, y: 150 }, { x: 150, y: 100 });
    scene.setLocked(group, true);
    end(reason);
    expect(sym.read(group)?.spec.angle).toBe(VERTICAL_AXIS);
  });

  it('leaves absent stored symmetry data absent when canceling', () => {
    const { scene, group, press } = rig();
    scene.update(group, { data: { label: 'Sketch' } });
    press('angle', { x: 100, y: 150 }, { x: 100, y: 50 })('cancel');
    expect(scene.get(group)?.data).toEqual({ label: 'Sketch' });
  });

  it('keeps a reparented child at its placement when canceling', () => {
    const { scene, group, press } = rig();
    const pose = { x: 20, y: 10, width: 10, height: 10 };
    const child = scene.add({ kind: 'mark', layer: 'main', parent: group, pose, data: {} });
    const end = press('center', { x: 100, y: 100 }, { x: 150, y: 100 });
    scene.move(child, null);
    const before = scene.get(child)?.pose;
    end('cancel');
    expect(scene.get(child)?.pose).toEqual(before);
    expect(scene.get(child)?.parent).toBeNull();
  });

  it('preserves an angle committed after the last preview', () => {
    const { sym, group, press } = rig();
    const end = press('angle', { x: 100, y: 150 }, { x: 150, y: 100 });
    sym.update(group, { spec: { angle: 1 } });
    end('commit');
    expect(sym.read(group)?.spec.angle).toBe(1);
  });

  it('does not edit a replacement group with the same id', () => {
    const { scene, sym, group, press } = rig();
    const original = scene.get(group)!;
    const end = press('angle', { x: 100, y: 150 }, { x: 150, y: 100 });
    scene.remove(group);
    scene.add(original as never);
    end.move({ x: 150, y: 120 });
    end('commit');
    expect(sym.read(group)?.spec.angle).toBe(VERTICAL_AXIS);
  });

  it('keeps a kind change made mid-drag when a center drag is canceled', () => {
    const { sym, group, press } = rig();
    const end = press('center', { x: 100, y: 100 }, { x: 140, y: 120 });
    sym.update(group, { spec: { kind: 'both' } });
    end('cancel');
    expect(sym.read(group)).toMatchObject({ spec: { kind: 'both' }, center: { x: 100, y: 100 } });
  });

  it('keeps a kind change made mid-drag when an angle drag commits, and lands the angle', () => {
    const { sym, group, press } = rig();
    const end = press('angle', { x: 100, y: 150 }, { x: 150, y: 100 });
    sym.update(group, { spec: { kind: 'both' } });
    end('commit');
    const read = sym.read(group)!;
    expect(read.spec.kind).toBe('both');
    expect(read.spec.angle).toBeCloseTo(0);
  });

  it('puts back the angle it previewed on a cancel', () => {
    const { sym, group, press } = rig();
    press('angle', { x: 100, y: 150 }, { x: 150, y: 100 })('cancel');
    expect(sym.read(group)!.spec.angle).toBeCloseTo(VERTICAL_AXIS);
  });
});

describe('guide geometry under a singular frame', () => {
  it('uses the unframed axis shared by the live copies', () => {
    const { scene, sym, group } = inFrame();
    scene.setPose(group, { x: 100, y: 50, width: 0, height: 0, transform: [0, 0, 0, 1] });
    sym.update(group, { spec: { angle: 0 } });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const dims = { width: 400, height: 400, dpr: 1 };
    const layer = guideOf(sym);
    const [axis] = layer.draw(undefined, view, dims);
    expect(axis?.kind).toBe('path');
    if (axis?.kind === 'path') expect(boundsOfPath(axis.path)).toMatchObject({ y: 50, width: 400, height: 0 });
    expect(layer.hitTest!(100, 50, undefined, view, dims)?.initialScratch).toMatchObject({ handle: 'center' });
  });
});

it('draws, picks, and drags the center in a panned and zoomed parallax layer', () => {
  const parallax = { pan: 0.5, zoom: 0.5 };
  const view = { x: 40, y: 20, scale: { x: 4, y: 4 } };
  const dims = { width: 400, height: 400, dpr: 1 };
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main', parallax }] });
  const sym = createSymmetry(scene as never);
  const center = { x: 100, y: 80 };
  const group = sym.create({ center });
  const guide = guideOf(sym);
  const plane = planeMap(view, parallax);
  const from = fromPlane(plane, center);
  const to = fromPlane(plane, { x: 115, y: 80 });
  const [x, y] = worldToScreen(center.x, center.y, viewToTransform(deriveParallaxView(view, parallax)));
  const dot = guide.draw(undefined, view, dims).at(-1);
  expect(dot?.kind).toBe('path');
  if (dot?.kind === 'path') expect(boundsOfPath(dot.path)).toMatchObject({ x: x - 6, y: y - 6 });
  const hit = guide.hitTest!(from.x, from.y, undefined, view, dims);
  expect(hit?.initialScratch).toMatchObject({ handle: 'center', group });
  const ctx = (world: typeof center) => ({
    world, screen: world, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { scene, view: { get: () => view } },
    drag: { start: from, current: world, delta: { x: world.x - from.x, y: world.y - from.y }, affordance: { payload: hit?.initialScratch } },
  }) as unknown as InvocationCtx;
  const action = sym.contribution.actions!.find(({ id }) => id === 'symmetry.dragHandle');
  const handle = (action?.invoker as OngoingInvoker).start(ctx(from), undefined);
  handle.onMove!(ctx(to));
  handle.onEnd!(ctx(to), 'commit');
  expect(sym.read(group)?.center).toEqual({ x: 115, y: 80 });
});
