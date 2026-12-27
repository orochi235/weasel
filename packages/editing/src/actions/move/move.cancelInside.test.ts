/** A drag canceled from inside one of its own callbacks leaves no preview behind. */
import { describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, type MoveBehavior, type RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

function drag(optsFor: (cancel: () => void) => BindingOptions) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
  const base = { world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS, deps: { operands: { get: () => [a] as NodeId[] }, scene } };
  const at = (x: number): InvocationCtx => ({
    ...base, world: { x, y: 5 }, drag: { start: { x: 5, y: 5 }, current: { x, y: 5 }, delta: { x: x - 5, y: 0 } },
  }) as unknown as InvocationCtx;
  let handle: OngoingHandle;
  const opts = optsFor(() => handle.onEnd!(at(25), 'cancel'));
  handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, opts) as OngoingHandle;
  return { scene, a, handle, at };
}

describe('moveAction canceled from inside a move', () => {
  it('runs no frame after onRunStart cancels it', () => {
    const onMove = vi.fn();
    const onRunEnd = vi.fn();
    const { scene, a, handle, at } = drag((cancel) => ({ params: { onRunStart: cancel, onRunEnd }, behaviors: [{ onMove }] }) as unknown as BindingOptions);
    handle.onMove!(at(25));
    expect(onMove).not.toHaveBeenCalled();
    expect(onRunEnd).toHaveBeenCalledExactlyOnceWith(false);
    expect(scene.overrides.read(a)).toBeUndefined();
  });

  it('publishes nothing from the frame a behavior cancels it in', () => {
    const { scene, a, handle, at } = drag((cancel) => ({ behaviors: [{ onMove: () => { cancel(); } } as MoveBehavior<unknown>] }));
    handle.onMove!(at(25));
    expect(scene.overrides.read(a)).toBeUndefined();
  });
});
