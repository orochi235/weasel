/** A group that is its members, dropped into a turned group with reparent-on-drop: its members keep the world pose the drag showed. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, unionOfChildren, RIGID_POSE_COMPOSITION, scenePoseFrame } from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import type { NodeId, RectPose } from '@weasel-js/core';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('moveAction — an envelope reparented into a turned group', () => {
  it('lands its members unturned, where the drag showed them', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const target = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 0, width: 200, height: 200, rotation: Math.PI / 6 } });
    const group = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 },
      dependsOn: 'children', derivePose: unionOfChildren,
    });
    const mark = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const base = {
      world: { x: 5, y: 5 }, modifiers: MODS,
      deps: { operands: { get: () => [group] as NodeId[] }, scene, nodeAtPoint: () => target },
    };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, { params: { reparentOnDrop: 'into' } } as BindingOptions);
    const drag = { start: { x: 5, y: 5 }, current: { x: 205, y: 105 }, delta: { x: 200, y: 100 } };
    const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(group)!.parent).toBe(target);
    expectSamePose(scenePoseFrame(scene as never).world(mark) as RectPose, { x: 200, y: 100, width: 10, height: 10 });
  });
});
