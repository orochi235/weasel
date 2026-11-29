/**
 * Where a layout child dragged out of its container lands: measured against the
 * container as drawn when it is turned, held in place by a container or page
 * that refuses it with a reason, and placed by the page rule's overlap otherwise.
 */
import { describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { createScene, RIGID_POSE_COMPOSITION, scenePoseFrame, type DropVerdict, type LayoutStrategy } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const L = asNodeId('l');
const C = asNodeId('c');
const G = asNodeId('g');
const stack = {
  snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(),
} as unknown as LayoutStrategy<unknown>;

/** Drag `id` so the center of its world box lands at `to`, and let go. */
function release(
  scene: Scene<unknown, string, unknown>, id: NodeId, to: { x: number; y: number },
  deps: Record<string, unknown> = {}, params: Record<string, unknown> = {},
) {
  const world = scenePoseFrame(scene as never).world(id) as RectPose;
  const from = { x: world.x + world.width / 2, y: world.y + world.height / 2 };
  const onRunEnd = vi.fn();
  const base = {
    world: from, modifiers: MODS,
    deps: { operands: { get: () => [id] }, scene, layout: { getLayout: (cid: string) => (cid === L ? stack : null) }, ...deps },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, { params: { onRunEnd, ...params } } as BindingOptions);
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: to.x - from.x, y: to.y - from.y } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  handle.onEnd!(at, 'commit');
  return onRunEnd;
}

describe('moveAction — a layout exit from a turned container', () => {
  function turned() {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    // Drawn upright from x 40 to 60 and y -40 to 60; its unturned box is x 0 to 100, y 0 to 20.
    scene.add({ id: L, kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 20, rotation: Math.PI / 2 } });
    scene.add({ id: C, kind: 'mark', layer: 'main', parent: L, data: {}, pose: { x: 45, y: 5, width: 10, height: 10 } });
    return scene as unknown as Scene<unknown, string, unknown>;
  }

  it('leaves the container when let go inside its unturned box but outside the box it draws', () => {
    const scene = turned();
    release(scene, C, { x: 5, y: 10 });
    expect(scene.get(C)!.parent).toBe(null);
  });

  it('stays in the container when let go inside the box it draws but outside its unturned one', () => {
    const scene = turned();
    release(scene, C, { x: 50, y: 50 });
    expect(scene.get(C)!.parent).toBe(L);
  });
});

describe('moveAction — a layout exit over a container that refuses it', () => {
  function plain() {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: L, kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 40, height: 40 } });
    scene.add({ id: C, kind: 'mark', layer: 'main', parent: L, data: {}, pose: { x: 5, y: 5, width: 10, height: 10 } });
    scene.add({ id: G, kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 0, width: 50, height: 50 } });
    return scene as unknown as Scene<unknown, string, unknown>;
  }

  it('moves nothing when the container refuses with a reason', () => {
    const scene = plain();
    const canDropInto = (parent: string): DropVerdict => (parent === G ? { refuse: 'G is full' } : true);
    const onRunEnd = release(scene, C, { x: 125, y: 25 }, { canDropInto }, { reparentOnDrop: 'into' });
    expect(scene.get(C)!.parent).toBe(L);
    expect(scene.get(C)!.pose).toEqual({ x: 5, y: 5, width: 10, height: 10 });
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('passes over one that refuses silently', () => {
    const scene = plain();
    const canDropInto = (parent: string): DropVerdict => parent !== G;
    release(scene, C, { x: 125, y: 25 }, { canDropInto }, { reparentOnDrop: 'into' });
    expect(scene.get(C)!.parent).toBe(null);
  });
});

describe('moveAction — a layout exit in a paged scene', () => {
  function paged(pasteboard: boolean) {
    const { scene } = pagedScene({ pasteboard });
    scene.add({ id: L, kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 40, height: 40 }, data: {} });
    scene.add({ id: C, kind: 'mark', layer: 'ink', parent: L, pose: { x: 5, y: 10, width: 40, height: 10 }, data: {} });
    return scene as unknown as Scene<unknown, string, unknown>;
  }

  it('moves nothing when let go over a page that refuses with a reason', () => {
    const scene = paged(false);
    const canDropInto = (parent: string): DropVerdict => (parent === PAGE_B ? { refuse: 'B is locked' } : true);
    const onRunEnd = release(scene, C, { x: 160, y: 25 }, { canDropInto });
    expect(scene.get(C)!.parent).toBe(L);
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('lands on the page its box overlaps most when let go between pages', () => {
    const scene = paged(true);
    release(scene, C, { x: 108, y: 15 });
    expect(scene.get(C)!.parent).toBe(PAGE_B);
  });
});
