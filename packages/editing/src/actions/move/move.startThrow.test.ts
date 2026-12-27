/** A move whose start throws partway leaves nothing it began open. */
import { describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { createScene, type RectPose, type ReflowTransition } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

function start(deps: (a: NodeId) => object, onStart?: () => void) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
  const behavior = { onStart, onCancel: vi.fn(), onSettled: vi.fn() };
  const base = { world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS, deps: { operands: { get: () => [a] }, scene, ...deps(a) } };
  const run = () => (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, { behaviors: [behavior] } as unknown as BindingOptions);
  return { behavior, run, a };
}

describe('moveAction — a start that throws', () => {
  it('cancels and settles the behaviors when a transform follower throws as it begins', () => {
    const { behavior, run } = start(() => ({ transformFollowers: [{ begin: () => { throw new Error('follower'); } }] }));
    expect(run).toThrow('follower');
    expect(behavior.onCancel).toHaveBeenCalledTimes(1);
    expect(behavior.onSettled).toHaveBeenCalledExactlyOnceWith(expect.anything(), false);
  });

  it('cancels the behaviors when what follows their start throws', () => {
    let started = false;
    const view = { get: () => null, planeOf: () => { if (started) throw new Error('view'); return null; } };
    const { behavior, run } = start(() => ({ view }), () => { started = true; });
    expect(run).toThrow('view');
    expect(behavior.onCancel).toHaveBeenCalledTimes(1);
    expect(behavior.onSettled).toHaveBeenCalledExactlyOnceWith(expect.anything(), false);
  });

  it('lets go of a node it caught mid-glide when a behavior throws as it starts', () => {
    const settle = vi.fn();
    const reflow = { glide: vi.fn(), settle, stop: vi.fn(), poseOf: () => ({ x: 3, y: 0, width: 10, height: 10 }) } as unknown as ReflowTransition;
    const { run, a } = start(() => ({ layout: { getLayout: () => null, reflow } }), () => { throw new Error('start'); });
    expect(run).toThrow('start');
    expect(settle).toHaveBeenCalledWith(a);
  });
});
