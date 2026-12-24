/** A move behavior reads `current` at the transform the behaviors before it shaped. */
import { describe, it, expect } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import type { MoveBehavior } from '@weasel-js/core/engine';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('move behavior chain', () => {
  it('shows a later behavior the poses an earlier one shaped', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    let seen: RectPose | undefined;
    const behaviors: MoveBehavior<RectPose>[] = [
      { onMove: (_ctx, t) => (t.kind === 'translate' ? { transform: { ...t, dy: 0 } } : undefined) },
      { onMove: (ctx) => { seen = ctx.current.get(a); } },
    ];
    const base = { world: { x: 0, y: 0 }, modifiers: MODS, deps: { operands: { get: () => [a] as NodeId[] }, scene } };
    const at = { ...base, world: { x: 30, y: 40 }, drag: { start: { x: 0, y: 0 }, current: { x: 30, y: 40 }, delta: { x: 30, y: 40 } } };
    const handle = (moveAction.invoker as OngoingInvoker)
      .start(base as unknown as InvocationCtx, { behaviors } as BindingOptions) as OngoingHandle;
    handle.onMove!(at as unknown as InvocationCtx);
    expect(seen).toMatchObject({ x: 30, y: 0 });
    handle.onEnd!(at as unknown as InvocationCtx, 'cancel');
  });
});
