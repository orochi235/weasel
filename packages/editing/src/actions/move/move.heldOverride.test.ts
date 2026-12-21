/** A node grabbed while a pose override holds it elsewhere drops where its drag preview showed it. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import { moveAction } from './action';

const A = asNodeId('a');
const T = asNodeId('target');
const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('moveAction on a node an override holds', () => {
  it('reparents it keeping the pose the drag showed, measured from where the override held it', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    scene.add({ id: T, kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 200, height: 200 } });
    scene.overrides.hold().set([[A, { x: 20, y: 0, width: 10, height: 10 }]]);
    const base = { world: { x: 25, y: 5 }, modifiers: MODS, deps: { operands: { get: () => [A] }, scene, nodeAtPoint: () => T } };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, { params: { reparentOnDrop: 'into' } } as BindingOptions);
    const drag = { start: { x: 25, y: 5 }, current: { x: 125, y: 105 }, delta: { x: 100, y: 100 } };
    const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(A)!.parent).toBe(T);
    // Shown at (120, 100) in world when let go; the target at (100, 100) stores that as (20, 0).
    expect(scene.get(A)!.pose).toEqual({ x: 20, y: 0, width: 10, height: 10 });
  });
});
