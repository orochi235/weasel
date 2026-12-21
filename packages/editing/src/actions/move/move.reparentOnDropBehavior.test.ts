/**
 * Reparent-on-drop in the move's behavior chain: last, so anything that
 * answers before it keeps the commit, and silent on a drag that went nowhere.
 */
import { describe, it, expect, vi } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import type { LayoutStrategy, MoveBehavior } from '@weasel-js/core/engine';
import { moveAction } from './action';
import * as ops from '@weasel-js/core/ops';

const A = asNodeId('a');
const T = asNodeId('target');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const HOME: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const SLOT: RectPose = { x: 120, y: 130, width: 10, height: 10 };

function drop(dx: number, more: { behaviors?: MoveBehavior<unknown>[]; deps?: object } = {}) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: HOME });
  scene.add({ id: T, kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 200, height: 200 } });
  const nodeAtPoint = vi.fn(() => T);
  const onRunEnd = vi.fn();
  const base = {
    world: { x: 5, y: 5 },
    modifiers: MODS,
    deps: { operands: { get: () => [A] }, scene, nodeAtPoint, ...more.deps },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(
    base as unknown as InvocationCtx,
    { behaviors: more.behaviors ?? [], params: { reparentOnDrop: 'top', onRunEnd } } as BindingOptions,
  );
  const drag = { start: { x: 5, y: 5 }, current: { x: 5 + dx, y: 5 + dx }, delta: { x: dx, y: dx } };
  const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
  handle.onMove!(at);
  handle.onEnd!(at, 'commit');
  return { scene, nodeAtPoint, onRunEnd };
}

describe('moveAction — reparent-on-drop behind the other behaviors', () => {
  it('reparents under the node the pointer is released over', () => {
    const { scene, nodeAtPoint, onRunEnd } = drop(195);
    expect(nodeAtPoint).toHaveBeenCalledTimes(1);
    expect(scene.get(A)!.parent).toBe(T);
    expect(onRunEnd).toHaveBeenCalledWith(true);
  });

  it('does not look for a drop target when a binding behavior answers at end', () => {
    const { scene, nodeAtPoint, onRunEnd } = drop(195, { behaviors: [{ onEnd: () => [] }] });
    expect(nodeAtPoint).not.toHaveBeenCalled();
    expect(scene.get(A)!.parent).toBe(null);
    expect(onRunEnd).toHaveBeenCalledWith(true);
  });

  it('does not look for one when a layout drop took the selection', () => {
    const layout = {
      snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
      childPoses: () => new Map(),
      getDropTargets: () => [{ pose: SLOT, origin: { x: SLOT.x, y: SLOT.y } }],
      reflowPoses: () => new Map(),
      commitDrop: () => [ops.setPose<RectPose>({ id: A, from: HOME, to: SLOT, label: 'Drop' })],
    } as unknown as LayoutStrategy<unknown>;
    const { scene, nodeAtPoint } = drop(195, { deps: { layout: { getLayout: (id: string) => (id === T ? layout : null) } } });
    expect(nodeAtPoint).not.toHaveBeenCalled();
    expect(scene.get(A)!.parent).toBe(T);
    // The slot is in world; the target at (100, 100) stores it in its frame.
    expect(scene.get(A)!.pose).toEqual({ ...SLOT, x: SLOT.x - 100, y: SLOT.y - 100 });
  });

  it('reparents where the pointer is let go when a behavior holds the pose where it started', () => {
    const hold: MoveBehavior<unknown> = { onMove: () => ({ transform: { kind: 'translate', dx: 0, dy: 0 } }) };
    const { scene, nodeAtPoint } = drop(195, { behaviors: [hold] });
    expect(nodeAtPoint).toHaveBeenCalledTimes(1);
    expect(scene.get(A)!.parent).toBe(T);
    // Kept where it was drawn, in the target's frame.
    expect(scene.get(A)!.pose).toEqual({ ...HOME, x: -100, y: -100 });
  });

  it('does not look for one, or commit, on a drag that went nowhere', () => {
    const { scene, nodeAtPoint, onRunEnd } = drop(0);
    expect(nodeAtPoint).not.toHaveBeenCalled();
    expect(scene.get(A)!.parent).toBe(null);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });
});
