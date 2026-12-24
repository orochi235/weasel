/** A swap drop: held still over a node of its shape for the dwell, a dragged node trades places with it on release. */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, asNodeId, RIGID_POSE_COMPOSITION, type RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { MoveBehavior } from '@weasel-js/core/engine';
import { moveAction } from './action';
import { swapOnDrop } from './behaviors/swapOnDrop';

const A = asNodeId('a');
const B = asNodeId('b');
const C = asNodeId('c');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function setup(selected: NodeId[] = [A], extra: object = {}) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
  scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: box(50, 0) });
  scene.add({ id: C, kind: 'mark', layer: 'main', data: {}, pose: box(100, 0, 30, 30) });
  // Hit-tests the document, front to back, as the canvas's dep would.
  const nodeAtPoint = (p: { x: number; y: number }, exclude?: Iterable<NodeId>) => {
    const out = new Set(exclude ?? []);
    for (const id of [...scene.roots].reverse()) {
      const pose = scene.get(id)!.pose;
      if (!out.has(id) && p.x >= pose.x && p.x <= pose.x + pose.width && p.y >= pose.y && p.y <= pose.y + pose.height) return id;
    }
    return null;
  };
  const deps = { operands: { get: () => selected }, scene, nodeAtPoint, ...extra };
  const at = (x: number, y: number) => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps,
    drag: { start: { x: 5, y: 5 }, current: { x, y }, delta: { x: x - 5, y: y - 5 } },
  }) as unknown as InvocationCtx;
  const start = (opts: BindingOptions) => (moveAction.invoker as OngoingInvoker).start(
    { world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS, deps } as unknown as InvocationCtx, opts,
  ) as OngoingHandle;
  return { scene, at, start };
}

const DWELL: BindingOptions = { params: { swapOnDrop: 'dwell' } };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('moveAction with swapOnDrop: dwell', () => {
  it('passing over a node moves as usual', () => {
    const { scene, at, start } = setup();
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(900);
    h.onEnd!(at(55, 5), 'commit');
    expect(scene.get(A)!.pose).toEqual(box(50, 0));
    expect(scene.get(B)!.pose).toEqual(box(50, 0));
    expect(scene.historyEntries().at(-1)?.label).toBe('Move');
  });

  it('held still for the dwell, previews the swap, outlines the target and shows the swap cursor', () => {
    const { scene, at, start } = setup();
    const h = start(DWELL);
    const changed = vi.fn();
    h.subscribe?.(changed);
    h.onMove!(at(55, 5));
    expect(h.cursor?.()).toBeUndefined();
    vi.advanceTimersByTime(1000);
    expect(changed).toHaveBeenCalled();
    expect(scene.overrides.read(B)?.pose).toEqual(box(0, 0));
    expect(h.cursor?.()).toEqual({ glyph: 'swap', fallback: 'move' });
    expect(h.overlay?.()).toEqual([expect.objectContaining({ kind: 'polyline', role: 'target' })]);
  });

  it('released armed, trades the two places in one undo step labeled Swap', () => {
    const { scene, at, start } = setup();
    const before = scene.historyEntries().length;
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    h.onMove!(at(57, 6));
    h.onEnd!(at(57, 6), 'commit');
    expect(scene.get(A)!.pose).toEqual(box(50, 0));
    expect(scene.get(B)!.pose).toEqual(box(0, 0));
    expect(scene.roots).toEqual([B, A, C]);
    expect(scene.historyEntries().length).toBe(before + 1);
    expect(scene.historyEntries().at(-1)?.label).toBe('Swap');
    scene.undo();
    expect(scene.get(A)!.pose).toEqual(box(0, 0));
    expect(scene.get(B)!.pose).toEqual(box(50, 0));
    expect(scene.roots).toEqual([A, B, C]);
  });

  it('moving off disarms it, and coming back starts the wait again', () => {
    const { scene, at, start } = setup();
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    h.onMove!(at(35, 5));
    expect(h.cursor?.()).toBeUndefined();
    expect(scene.overrides.read(B)).toBeUndefined();
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(600);
    expect(h.cursor?.()).toBeUndefined();
    vi.advanceTimersByTime(400);
    expect(h.cursor?.()).toEqual({ glyph: 'swap', fallback: 'move' });
  });

  it('never arms over a node of another size', () => {
    const { scene, at, start } = setup();
    const h = start(DWELL);
    h.onMove!(at(110, 10));
    vi.advanceTimersByTime(2000);
    expect(h.cursor?.()).toBeUndefined();
    h.onEnd!(at(110, 10), 'commit');
    expect(scene.get(C)!.pose).toEqual(box(100, 0, 30, 30));
  });

  it('never swaps a drag of several nodes', () => {
    const { scene, at, start } = setup([A, C]);
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(2000);
    h.onEnd!(at(55, 5), 'commit');
    expect(scene.get(B)!.pose).toEqual(box(50, 0));
    expect(scene.historyEntries().at(-1)?.label).toBe('Move');
  });

  it('is off by default', () => {
    const { scene, at, start } = setup();
    const h = start({});
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(2000);
    h.onEnd!(at(55, 5), 'commit');
    expect(scene.get(B)!.pose).toEqual(box(50, 0));
  });

  it('canceled while armed, changes nothing', () => {
    const { scene, at, start } = setup();
    const before = scene.historyEntries().length;
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    h.onEnd!(at(55, 5), 'cancel');
    expect(scene.get(A)!.pose).toEqual(box(0, 0));
    expect(scene.get(B)!.pose).toEqual(box(50, 0));
    expect(scene.historyEntries().length).toBe(before);
  });

  it('asks the canSwap dep', () => {
    const { scene, at } = setup();
    const h = (moveAction.invoker as OngoingInvoker).start({
      world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS,
      deps: { operands: { get: () => [A] }, scene, nodeAtPoint: () => B, canSwap: () => false },
    } as unknown as InvocationCtx, DWELL) as OngoingHandle;
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(2000);
    expect(h.cursor?.()).toBeUndefined();
  });
});

describe('swapOnDrop in a binding’s behaviors', () => {
  it('swaps with the node its targetAt names, after its own dwell', () => {
    const { scene, at, start } = setup();
    const targetAt = vi.fn(() => B as string);
    const h = start({ behaviors: [swapOnDrop({ dwellMs: 200, targetAt }) as MoveBehavior<unknown>] } as BindingOptions);
    h.onMove!(at(200, 200));
    vi.advanceTimersByTime(200);
    h.onEnd!(at(200, 200), 'commit');
    expect(targetAt).toHaveBeenCalledWith({ x: 200, y: 200 }, A);
    expect(scene.get(A)!.pose).toEqual(box(50, 0));
    expect(scene.get(B)!.pose).toEqual(box(0, 0));
  });
});

describe('moveAction with swapOnDrop: dwell, a derived node selected', () => {
  it('swaps the node the drag moves, not the derived one standing for it', () => {
    const { scene, at, start } = setup([asNodeId('pin')]);
    scene.add({
      id: asNodeId('pin'), kind: 'mark', layer: 'main', data: {}, pose: box(0, 300),
      dependsOn: [A], derivePose: (_n, deps) => {
        const p = deps[0]?.pose as RectPose | undefined;
        return p ? box(p.x, p.y + 20) : null;
      },
    });
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    h.onEnd!(at(55, 5), 'commit');
    expect(scene.get(A)!.pose).toEqual(box(50, 0));
    expect(scene.get(B)!.pose).toEqual(box(0, 0));
    expect(scene.historyEntries().at(-1)?.label).toBe('Swap');
  });
});

describe('moveAction with swapOnDrop: dwell, a target that goes or sits on another plane', () => {
  it('disarms a target that may no longer trade places with the dragged node', () => {
    let swaps = true;
    const { at, start } = setup([A], { canSwap: () => swaps });
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    expect(h.cursor?.()).toEqual({ glyph: 'swap', fallback: 'move' });
    swaps = false;
    h.onMove!(at(56, 5));
    expect(h.cursor?.()).toBeUndefined();
    expect(h.overlay?.() ?? []).toEqual([]);
  });

  it('outlines a target on a parallax plane where the edited plane shows it', () => {
    const view = { get: () => null, planeOf: () => ({ scale: { x: 1, y: 1 }, offset: { x: -50, y: 0 } }) };
    const { at, start } = setup([A], { view });
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    const [outline] = h.overlay?.() as unknown as { points: { x: number }[] }[];
    const xs = outline!.points.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([100, 110]);
  });

  it.each<[string, (scene: ReturnType<typeof setup>['scene']) => void]>([
    ['the target is deleted', (scene) => scene.remove(B)],
    ['the target is locked', (scene) => scene.setLocked(B, true)],
    ['the dragged node is deleted', (scene) => scene.remove(A)],
  ])('never arms when %s during the wait', (_name, change) => {
    const { scene, at, start } = setup();
    const h = start(DWELL);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(500);
    change(scene);
    expect(() => vi.advanceTimersByTime(1000)).not.toThrow();
    expect(h.cursor?.()).toBeUndefined();
    expect(h.overlay?.() ?? []).toEqual([]);
  });
});

describe('moveAction with swapOnDrop: dwell, inside scrolled content', () => {
  const G = asNodeId('scrolled');
  /** `inner` stored at x 105 in a group scrolled by 50, so shown at x 55; `outer` a root at x 200. */
  function scrolled(dragged: 'inner' | 'outer', to: { x: number; y: number }) {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    scene.add({ id: G, kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 100, 100) });
    const inner = scene.add({ kind: 'mark', layer: 'main', parent: G, data: {}, pose: box(105, 0) });
    const outer = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(200, 0) });
    scene.scroll.set(G, { x: 50, y: 0 });
    const [id, target] = dragged === 'inner' ? [inner, outer] : [outer, inner];
    const from = { x: dragged === 'inner' ? 60 : 205, y: 5 };
    const deps = { operands: { get: () => [id] }, scene, nodeAtPoint: () => target };
    const base = { world: from, screen: from, modifiers: MODS, deps };
    const h = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, DWELL) as OngoingHandle;
    const move = (at: { x: number; y: number }) => h.onMove!(
      { ...base, world: at, drag: { start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y } } } as unknown as InvocationCtx);
    move(to);
    vi.advanceTimersByTime(1000);
    const [outline] = h.overlay?.() as unknown as { points: { x: number }[] }[];
    return { scene, target, h, move, left: Math.min(...outline!.points.map((p) => p.x)) };
  }

  it('outlines the target where it is shown, and stays armed while the pointer is on it', () => {
    const { h, move, left } = scrolled('outer', { x: 60, y: 5 });
    expect(left).toBe(55);
    move({ x: 62, y: 5 });
    expect(h.cursor?.()).toEqual({ glyph: 'swap', fallback: 'move' });
  });

  it('slides the target to where the dragged node was shown', () => {
    const { scene, target } = scrolled('inner', { x: 205, y: 5 });
    expect(scene.overrides.read(target)?.pose).toMatchObject(box(55, 0));
  });
});
