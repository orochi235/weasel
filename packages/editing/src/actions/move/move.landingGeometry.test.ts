/**
 * Every commit that lands a node writes its data-held geometry with its pose,
 * as the translate commit does: a reparent-on-drop, a page drop and a
 * layout exit, and the members a landed envelope brings along.
 */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { createScene, unionOfChildren, type GeometryProjection, type LayoutStrategy } from '@weasel-js/core/engine';
import { PAGE_BForTests as PAGE_B, PAGE_AForTests as PAGE_A, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
/** Records the transform each node's geometry took. */
const projection: GeometryProjection = { transform: (_node, m) => ({ m: [...m] }) };

function drag(scene: Scene<unknown, string, unknown>, ids: NodeId[], delta: { x: number; y: number }, deps: object, options: object = {}) {
  const base = { world: { x: 5, y: 5 }, modifiers: MODS, deps: { operands: { get: () => ids }, scene, geometryProjection: projection, ...deps } };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, options as BindingOptions);
  const current = { x: 5 + delta.x, y: 5 + delta.y };
  const at = { ...base, world: current, drag: { start: base.world, current, delta } } as unknown as InvocationCtx;
  handle.onMove!(at);
  handle.onEnd!(at, 'commit');
}

const geometryOf = (scene: Scene<unknown, string, unknown>, id: NodeId) => (scene.get(id)!.data as { m?: number[] }).m;

describe('moveAction — a landing writes data-held geometry', () => {
  it('on a reparent-on-drop, for the root', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const t = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 40, y: 0, width: 100, height: 100 } });
    drag(scene, [a], { x: 50, y: 0 }, { nodeAtPoint: () => t }, { params: { reparentOnDrop: 'into' } });
    expect(scene.get(a)!.parent).toBe(t);
    expect(geometryOf(scene, a)).toEqual([1, 0, 0, 1, 10, 0]);
  });

  it('on a page drop, for the root', () => {
    const { scene } = pagedScene({ pasteboard: false });
    const a = scene.add({ kind: 'mark', layer: 'ink', parent: PAGE_A, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    drag(scene as unknown as Scene<unknown, string, unknown>, [a], { x: 120, y: 0 }, {});
    expect(scene.get(a)!.parent).toBe(PAGE_B);
    expect(geometryOf(scene as unknown as Scene<unknown, string, unknown>, a)).toEqual([1, 0, 0, 1, 10, 0]);
  });

  it('on a layout exit, for the root', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;
    const l = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 40, height: 40 } });
    const c = scene.add({ kind: 'mark', layer: 'main', parent: l, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const stack = { childPoses: () => new Map() } as unknown as LayoutStrategy<unknown>;
    drag(scene, [c], { x: 100, y: 0 }, { layout: { getLayout: (id: string) => (id === l ? stack : null) } });
    expect(scene.get(c)!.parent).toBe(null);
    expect(geometryOf(scene, c)).toEqual([1, 0, 0, 1, 100, 0]);
  });

  it('for the members of an envelope a snap lands', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;
    const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 0, width: 100, height: 100 } });
    const group = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 }, dependsOn: 'children', derivePose: unionOfChildren,
    });
    const mark = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const behavior = snapToContainer<RectPose>({
      dwellMs: 0, isInstant: () => true, findTarget: () => ({ parentId: box, slotPose: { x: 120, y: 20, width: 10, height: 10 } }),
    });
    drag(scene, [group], { x: 110, y: 10 }, {}, { behaviors: [behavior] });
    expect(scene.get(group)!.parent).toBe(box);
    expect(geometryOf(scene, mark)).toEqual([1, 0, 0, 1, 20, 20]);
  });
});

