/** What a committed move leaves for "transform again": a translate only when it moved the selection by the drag. */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker, NodeId } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import { lastTransform, recordTransform } from '@weasel-js/core';
import { moveAction } from './action';
import { snapBackOrDelete } from './behaviors/snapBackOrDelete';

const A = asNodeId('a');
const B = asNodeId('b');
const G = asNodeId('g');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
  scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: box(50, 0) });
  scene.add({ id: G, kind: 'group', layer: 'main', data: {}, pose: box(200, 0, 100, 100) });
  const nodeAtPoint = (p: { x: number; y: number }, exclude?: Iterable<NodeId>) => {
    const out = new Set(exclude ?? []);
    for (const id of [...scene.roots].reverse()) {
      const pose = scene.get(id)!.pose;
      if (!out.has(id) && p.x >= pose.x && p.x <= pose.x + pose.width && p.y >= pose.y && p.y <= pose.y + pose.height) return id;
    }
    return null;
  };
  const deps = { operands: { get: () => [A] }, scene, nodeAtPoint };
  const at = (x: number, y: number) => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps,
    drag: { start: { x: 5, y: 5 }, current: { x, y }, delta: { x: x - 5, y: y - 5 } },
  }) as unknown as InvocationCtx;
  const start = (opts: BindingOptions) => (moveAction.invoker as OngoingInvoker).start(
    { world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS, deps } as unknown as InvocationCtx, opts,
  ) as OngoingHandle;
  recordTransform(scene, { kind: 'rotate', angle: 1, pivot: 'union' }, [A]);
  return { scene, at, start };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('moveAction — transform again', () => {
  it('records a plain move as a translate by the drag', () => {
    const { scene, at, start } = setup();
    const h = start({});
    h.onMove!(at(25, 15));
    h.onEnd!(at(25, 15), 'commit');
    expect(lastTransform(scene)).toMatchObject({ kind: 'translate', dx: 20, dy: 10 });
  });

  it('records a reparenting drop as a translate by the drag', () => {
    const { scene, at, start } = setup();
    const h = start({ params: { reparentOnDrop: 'top' } } as BindingOptions);
    h.onMove!(at(225, 15));
    h.onEnd!(at(225, 15), 'commit');
    expect(scene.get(A)!.parent).toBe(G);
    expect(lastTransform(scene)).toMatchObject({ kind: 'translate', dx: 220, dy: 10 });
  });

  it('forgets the last transform after a swap, which moved nothing by the drag', () => {
    const { scene, at, start } = setup();
    const h = start({ params: { swapOnDrop: 'dwell' } } as BindingOptions);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(1000);
    h.onMove!(at(57, 6));
    h.onEnd!(at(57, 6), 'commit');
    expect(scene.get(B)!.pose).toEqual(box(0, 0));
    expect(lastTransform(scene)).toBeUndefined();
  });

  it('forgets the last transform after a drop that deletes the dragged node', () => {
    const { scene, at, start } = setup();
    const h = start({ behaviors: [snapBackOrDelete<RectPose>({ radius: 1, onFreeRelease: 'delete' })] } as BindingOptions);
    h.onMove!(at(125, 75));
    h.onEnd!(at(125, 75), 'commit');
    expect(scene.get(A)).toBeUndefined();
    expect(lastTransform(scene)).toBeUndefined();
  });
});
