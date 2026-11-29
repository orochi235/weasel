/** Two roots snapped into one container, each to its own slot: what rides the second is previewed with it, where the commit lands it. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { createScene, effectivePose, scenePoseFrame, unionOfChildren } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import { moveAction } from './action';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('moveAction — snapToContainer with a slot per root', () => {
  it('previews a second root\'s members at that root\'s own slot', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 150, y: 0, width: 300, height: 300 } });
    const first = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const group = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 }, dependsOn: 'children', derivePose: unionOfChildren,
    });
    const member = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 0, y: 50, width: 10, height: 10 } });
    const slots = new Map<string, RectPose>([[first, { x: 200, y: 0, width: 10, height: 10 }], [group, { x: 300, y: 100, width: 10, height: 10 }]]);
    const behavior = snapToContainer<RectPose>({
      dwellMs: 0, isInstant: () => true, findTarget: (id) => ({ parentId: box, slotPose: slots.get(id)! }),
    });
    const base = { world: { x: 5, y: 5 }, modifiers: MODS, deps: { operands: { get: () => [first, group] as NodeId[] }, scene } };
    const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, { behaviors: [behavior] } as BindingOptions);
    const drag = { start: { x: 5, y: 5 }, current: { x: 15, y: 5 }, delta: { x: 10, y: 0 } };
    const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    handle.onMove!(at);
    expect(effectivePose(scene, scene.get(member)!)).toEqual({ x: 300, y: 100, width: 10, height: 10 });
    handle.onEnd!(at, 'commit');
    expect(scenePoseFrame(scene as never).world(member)).toEqual({ x: 300, y: 100, width: 10, height: 10 });
  });
});
