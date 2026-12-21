/** A dragged envelope's member stored on a layer with a plane of its own moves by the drag as that plane measures it. */
import { describe, expect, it } from 'vitest';
import { moveAction } from './action';
import type { InvocationCtx, OngoingHandle, OngoingInvoker, SelectionApi } from '@weasel-js/routing';
import { createScene, unionOfChildren } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';

const DRAG = { start: { x: 5, y: 5 }, current: { x: 25, y: 5 }, delta: { x: 20, y: 0 } };

describe('moveAction with an unselected member on another plane', () => {
  it('translates the member by the drag carried into its own plane', () => {
    const scene = createScene<object, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far' }] });
    const envelope = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 },
      dependsOn: 'children', derivePose: unionOfChildren,
    });
    const near = scene.add({ kind: 'mark', layer: 'main', parent: envelope, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const far = scene.add({ kind: 'mark', layer: 'far', parent: envelope, data: {}, pose: { x: 40, y: 0, width: 10, height: 10 } });
    // The far layer's world runs at half the edited plane's scale.
    const view = { get: () => null, planeOf: (layer: string) => (layer === 'far' ? { scale: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 } } : null) };
    const ctx = (d?: typeof DRAG) => ({
      world: d ? d.current : { x: 5, y: 5 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [envelope] } as unknown as SelectionApi, scene, view },
      drag: d,
    }) as unknown as InvocationCtx;
    const handle = (moveAction.invoker as OngoingInvoker).start(ctx(), {}) as OngoingHandle;
    handle.onMove!(ctx(DRAG));
    handle.onEnd!(ctx(DRAG), 'commit');
    expect(scene.get(near)!.pose.x).toBe(20);
    expect(scene.get(far)!.pose.x).toBe(50);
  });
});
