/** Clone, rotate, and resize land where the pointer was released, when that is past the last move. */
import { describe, it, expect } from 'vitest';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import { cloneAction } from './clone/action';
import { rotateAction } from './rotate/action';
import { resizeAction } from './resize/action';

type Pose = RectPose & { rotation?: number };
const MODS = { alt: false, ctrl: false, meta: false, shift: false };

function setup() {
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 20, rotation: 0 } });
  const deps = { operands: { get: () => [a] as NodeId[], set: () => {} }, scene };
  const at = (start: { x: number; y: number }, x: number, y: number, affordance?: unknown): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps,
    drag: { start, current: { x, y }, delta: { x: x - start.x, y: y - start.y }, ...(affordance ? { affordance } : {}) },
  }) as unknown as InvocationCtx;
  return { scene, a, at };
}

const begin = (invoker: unknown, ctx: InvocationCtx) => (invoker as OngoingInvoker).start(ctx, undefined) as OngoingHandle;

describe('a release past the last move', () => {
  it('lands a clone\'s copy at the release', () => {
    const { scene, a, at } = setup();
    const s = { x: 5, y: 5 };
    const h = begin(cloneAction.invoker, at(s, 5, 5));
    h.onMove!(at(s, 15, 5));
    h.onEnd!(at(s, 45, 5), 'commit');
    const copy = [...scene.renderOrder()].find((id) => id !== a)!;
    expect(scene.get(copy)!.pose.x).toBe(40);
  });

  it('turns a rotate to the release', () => {
    const { scene, a, at } = setup();
    const s = { x: 30, y: 10 };
    const h = begin(rotateAction.invoker, at(s, 30, 10));
    h.onMove!(at(s, 30, 12));
    h.onEnd!(at(s, 10, 30), 'commit');
    expect(scene.get(a)!.pose.rotation).toBeCloseTo(Math.PI / 2, 9);
  });

  it('sizes a resize to the release', () => {
    const { scene, a, at } = setup();
    const s = { x: 20, y: 20 };
    const handle = { kind: 'handle:bottom-right', targetIds: [a as string], anchor: { x: 'min', y: 'min' } };
    const h = begin(resizeAction.invoker, at(s, 20, 20, handle));
    h.onMove!(at(s, 25, 25, handle));
    h.onEnd!(at(s, 40, 40, handle), 'commit');
    expect(scene.get(a)!.pose).toMatchObject({ x: 0, y: 0, width: 40, height: 40 });
  });
});
