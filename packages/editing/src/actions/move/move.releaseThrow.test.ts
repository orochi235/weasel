/** A release whose last frame throws still closes every behavior, and nothing the drag left pending repaints it. */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose, type MoveBehavior } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { moveAction } from './action';
import { commitMove } from './commit';

const A = asNodeId('a');
const B = asNodeId('b');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
  scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: box(50, 0) });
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
  return { scene, at, start };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('moveAction — a release frame that throws', () => {
  it('cancels every behavior and lets no pending dwell repaint the closed drag', () => {
    const { scene, at, start } = setup();
    let calls = 0;
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    const thrower: MoveBehavior<unknown> = {
      onMove: (_ctx, proposed) => {
        // The release's own frame, the second, is the one that throws.
        if (++calls === 2) throw new Error('frame failed');
        return { transform: proposed };
      },
      onEnd,
      onCancel,
    };
    const h = start({ params: { swapOnDrop: 'dwell' }, behaviors: [thrower] } as BindingOptions);
    h.onMove!(at(55, 5));
    vi.advanceTimersByTime(500);
    expect(() => h.onEnd!(at(58, 5), 'commit')).toThrow('frame failed');
    expect(onEnd).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(scene.overrides.read(A)).toBeUndefined();
    expect(scene.overrides.read(B)).toBeUndefined();
    expect(scene.get(A)!.pose).toEqual(box(0, 0));
  });
});

it('leaves the release untold when building the end facts throws', () => {
  const told = vi.fn();
  const onEnd = vi.fn();
  const pose = box(0, 0);
  const input = {
    session: {
      ids: [A], cascadeIds: [], carried: new Set(),
      scene: { get: () => { throw new Error('parent unavailable'); } },
      startPoses: new Map([[A, pose]]),
      gestureCtx: { current: new Map() },
      behaviors: [{ onEnd }],
    },
    delta: { dx: 5, dy: 0, posed: new Map([[A, { dx: 5, dy: 0, pose }]]) },
    at: { x: 10, y: 5 },
    told,
  } as unknown as Parameters<typeof commitMove>[0];
  expect(() => commitMove(input)).toThrow('parent unavailable');
  expect(told).not.toHaveBeenCalled();
  expect(onEnd).not.toHaveBeenCalled();
});
