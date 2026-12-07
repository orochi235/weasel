import { describe, expect, it } from 'vitest';
import {
  asNodeId, createScene, RECT_POSE_COMPOSITION, type InvocationCtx, type OngoingInvoker, type RectPose, type RenderLayer,
} from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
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
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 100 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    const press = (handle: string, start: { x: number; y: number }, to: { x: number; y: number }) => {
      const h = (createSymmetryHandleAction(sym).invoker as OngoingInvoker).start(ctx(group, handle, start, start), undefined);
      h.onMove!(ctx(group, handle, start, to));
      return (reason: 'commit' | 'cancel') => h.onEnd!(ctx(group, handle, start, to), reason);
    };
    return { sym, group, press };
  };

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
