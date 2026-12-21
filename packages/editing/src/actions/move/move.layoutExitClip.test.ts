/** A layout child dragged out of its container lands only in a group drawn where it is let go, not in one a clip hides there. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, type LayoutStrategy, type RectPose } from '@weasel-js/core/engine';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const stack = { childPoses: () => new Map() } as unknown as LayoutStrategy<unknown>;

describe('moveAction — a layout exit over a clipped-out group', () => {
  it('does not reparent into a group its clipping container hides at the drop', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const clipper = scene.add({ kind: 'group', layer: 'main', data: {}, clip: 'outline', pose: { x: 0, y: 0, width: 100, height: 100 } });
    // Wholly in the clipper's overflow.
    const hidden = scene.add({ kind: 'group', layer: 'main', parent: clipper, data: {}, pose: { x: 200, y: 0, width: 50, height: 50 } });
    const g = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 500, y: 0, width: 40, height: 40 } });
    const n = scene.add({ kind: 'mark', layer: 'main', parent: g, data: {}, pose: { x: 10, y: 10, width: 10, height: 10 } });
    const deps = { operands: { get: () => [n] }, scene, layout: { getLayout: (id: string) => (id === g ? stack : null) } };
    const from = { x: 515, y: 15 };
    const base = { world: from, modifiers: MODS, deps };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, { params: {} } as BindingOptions);
    const to = { x: 225, y: 25 };
    const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: to.x - from.x, y: to.y - from.y } } } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(n)!.parent).not.toBe(hidden);
    expect(scene.get(n)!.parent).toBe(null);
  });
});
