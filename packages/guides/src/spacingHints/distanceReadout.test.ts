import { describe, expect, it, vi } from 'vitest';
import { createScene, createSnapOutcomeStore, type CanvasExtensionApi } from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { createDistanceReadoutContribution } from './distanceReadout';

type Pose = { x: number; y: number; width: number; height: number };

function fixture(opts?: Parameters<typeof createDistanceReadoutContribution>[0], drawnAt?: number, extra: Partial<ActionDeps> = {}) {
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main', visible: true, locked: false }] });
  const frame = drawnAt === undefined ? undefined : scene.add({
    kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
    units: { system: { base: 'in', units: { in: 1 } }, drawnAt },
  });
  const inFrame = frame === undefined ? {} : { parent: frame };
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {}, ...inFrame });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 30, y: 0, width: 10, height: 10 }, data: {}, ...inFrame });
  const c = scene.add({ kind: 'mark', layer: 'main', pose: { x: 30, y: 40, width: 10, height: 10 }, data: {}, ...inFrame });
  let selected: NodeId[] = [a];
  const nodeAtPoint = vi.fn((p: { x: number; y: number }, exclude?: Iterable<NodeId>) => {
    const ex = new Set(exclude);
    if (p.x >= 30 && p.y >= 40 && !ex.has(c)) return c;
    if (p.x >= 30 && !ex.has(b)) return b;
    if (p.x < 10 && !ex.has(a)) return a;
    return null;
  });
  const store = createSnapOutcomeStore();
  const deps = {
    scene,
    snapReadout: { store },
    nodeAtPoint,
    selection: { get: () => selected },
    ...extra,
  } as unknown as ActionDeps;
  const r = createDistanceReadoutContribution(opts);
  const heard = vi.fn();
  store.subscribe(heard);
  const el = document.createElement('div');
  const detach = r.attach!({ element: el } as unknown as CanvasExtensionApi, {} as never);
  const run = (params: Record<string, unknown>) => r.actions![0].invoker!.timing === 'immediate'
    && (r.actions![0].invoker as { run: (d: ActionDeps, p: unknown) => void }).run(deps, params);
  return { r, run, deps, store, heard, el, detach, select: (ids: NodeId[]) => { selected = ids; }, a, b };
}

describe('createDistanceReadoutContribution', () => {
  it('shows the distance from the selection to the shape under the pointer while the modifier is held', () => {
    const { r, run, store, heard } = fixture();
    run({ show: true, world: { x: 35, y: 5 } });
    expect(r.read().gaps).toEqual([{ axis: 'x', min: 10, max: 30, at: 5 }]);
    expect(store.get()).toEqual([{ kind: 'distance', from: { x: 10, y: 5 }, to: { x: 30, y: 5 }, value: 20 }]);
    expect(heard).toHaveBeenCalledTimes(1);
    run({ show: false, world: { x: 35, y: 5 } });
    expect(r.read().gaps).toEqual([]);
    expect(store.get()).toEqual([]);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('divides a distance by the magnification its frame declares it is drawn at', () => {
    const { run, store } = fixture(undefined, 2);
    run({ show: true, world: { x: 35, y: 5 } });
    expect(store.get()).toEqual([{ kind: 'distance', from: { x: 10, y: 5 }, to: { x: 30, y: 5 }, value: 10 }]);
  });

  it('measures the boxes the canvas draws, stroke included, as its spacing snap does', () => {
    // Each shape's ink reaches 2 past its pose box: the 20-unit pose gap is 16 ink to ink.
    const grow = (b: Pose): Pose => ({ x: b.x - 2, y: b.y - 2, width: b.width + 4, height: b.height + 4 });
    const drawnBoxes = (() => {
      const framed = (_id: unknown, pose: unknown) => grow(pose as Pose);
      return { framed, aabb: framed, extents: () => ({ left: 2, right: 2, top: 2, bottom: 2 }) };
    }) as unknown as ActionDeps['drawnBoxes'];
    const { r, run } = fixture(undefined, undefined, { drawnBoxes });
    run({ show: true, world: { x: 35, y: 5 } });
    expect(r.read().gaps).toEqual([{ axis: 'x', min: 12, max: 28, at: 5 }]);
  });

  it('shows nothing over empty canvas, over the selection itself, or with nothing selected', () => {
    const { r, run, select, heard } = fixture();
    run({ show: true, world: { x: 20, y: 5 } });
    run({ show: true, world: { x: 5, y: 5 } });
    expect(r.read().gaps).toEqual([]);
    select([]);
    run({ show: true, world: { x: 35, y: 5 } });
    expect(r.read().gaps).toEqual([]);
    expect(heard).not.toHaveBeenCalled();
  });

  it('hides on a press', () => {
    const { r, run, el, store } = fixture();
    run({ show: true, world: { x: 35, y: 5 } });
    el.dispatchEvent(new Event('pointerdown'));
    expect(r.read().gaps).toEqual([]);
    expect(store.get()).toEqual([]);
  });

  it('refuses a second canvas while one is attached, and takes one again once detached', () => {
    const { r, detach } = fixture();
    const other = { element: document.createElement('div') } as unknown as CanvasExtensionApi;
    expect(() => r.attach!(other, {} as never)).toThrow(/one canvas/);
    (detach as () => void)();
    expect(() => r.attach!(other, {} as never)).not.toThrow();
  });

  it('leaves the marks another readout wrote last when it detaches', () => {
    const first = fixture();
    const second = createDistanceReadoutContribution({ id: 'second', color: '#e0397f' });
    second.attach!({ element: document.createElement('div') } as unknown as CanvasExtensionApi, {} as never);
    first.run({ show: true, world: { x: 35, y: 5 } });
    // A second readout on the same store measures the same pair, and its marks cover the first's.
    (second.actions![0].invoker as { run: (d: ActionDeps, p: unknown) => void }).run(first.deps, { show: true, world: { x: 35, y: 5 } });
    (first.detach as () => void)();
    expect(second.read().gaps.length).toBeGreaterThan(0);
    expect(first.store.get().length).toBeGreaterThan(0);
    expect(first.store.get().every((m) => m.color === '#e0397f')).toBe(true);
  });

  it('binds a hover with the modifier held, one without it, and the pointer leaving', () => {
    const { r } = fixture();
    expect(r.bindings!.map((b) => [b.spec, b.opts?.params])).toEqual([
      [{ kind: 'hover', mods: { alt: true, ctrl: 'optional', meta: 'optional', shift: 'optional' } }, { show: true }],
      [{ kind: 'hover', mods: { alt: false, ctrl: 'optional', meta: 'optional', shift: 'optional' } }, { show: false }],
      [{ kind: 'hover', motion: 'leave', mods: ANY_MODS }, { show: false }],
    ]);
  });

  it('mounts no layer of its own', () => {
    expect(fixture().r.overlay).toBeUndefined();
  });

  it('writes a leader to a shape it shares no range with as a line mark', () => {
    const { run, store } = fixture();
    run({ show: true, world: { x: 35, y: 45 } });
    expect(store.get()).toEqual([
      { kind: 'distance', from: { x: 10, y: 5 }, to: { x: 30, y: 5 }, value: 20 },
      { kind: 'distance', from: { x: 5, y: 10 }, to: { x: 5, y: 40 }, value: 30 },
      { kind: 'line', from: { x: 30, y: 5 }, to: { x: 30, y: 40 } },
      { kind: 'line', from: { x: 5, y: 40 }, to: { x: 30, y: 40 } },
    ]);
  });

  it('stamps its color on the distance and the leader', () => {
    const { run, store } = fixture({ color: '#e0397f' });
    run({ show: true, world: { x: 35, y: 45 } });
    expect(store.get().map((m) => m.color)).toEqual(Array(4).fill('#e0397f'));
  });
});
