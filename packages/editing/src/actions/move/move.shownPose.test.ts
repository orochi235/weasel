/**
 * A behavior can place a dragged root by the drag's translation or by a pose of its own. Whatever reads the
 * drag after it (a later behavior, the preview, the commit) reads one pose per root, where it is shown.
 */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, RIGID_POSE_COMPOSITION, scenePoseFrame, unionOfChildren, type MoveBehavior } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import { moveAction } from './action';
import { clampMove } from './behaviors/clampMove';
import { snapBackOrDelete } from './behaviors/snapBackOrDelete';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function fixture() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const add = (pose: RectPose, parent: NodeId | null = null) => scene.add({ kind: 'mark', layer: 'main', parent, data: {}, pose });
  const world = (id: NodeId) => {
    const { x, y } = scenePoseFrame(scene as never).world(id) as RectPose;
    return { x, y };
  };
  const drag = (ids: NodeId[], behaviors: MoveBehavior<RectPose>[], deps: object = {}, params: object = {}) => {
    const base = { world: { x: 5, y: 5 }, modifiers: MODS, deps: { operands: { get: () => ids, set: () => {} }, scene, ...deps } };
    const at = (dx: number, dy = 0): InvocationCtx => ({
      ...base,
      world: { x: 5 + dx, y: 5 + dy },
      drag: { start: { x: 5, y: 5 }, current: { x: 5 + dx, y: 5 + dy }, delta: { x: dx, y: dy } },
    }) as unknown as InvocationCtx;
    const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, { behaviors, params } as BindingOptions) as OngoingHandle;
    return { move: (dx: number, dy = 0) => handle.onMove!(at(dx, dy)), end: (dx: number, dy = 0) => handle.onEnd!(at(dx, dy), 'commit') };
  };
  return { scene, add, world, drag };
}

const slotting = (parentId: string, slots: ReadonlyMap<string, RectPose>): MoveBehavior<RectPose> => snapToContainer<RectPose>({
  dwellMs: 0, isInstant: () => true, findTarget: (id) => ({ parentId, slotPose: slots.get(id)! }),
});

/** Poses `id` at `pose` on every frame, and leaves the commit to whatever comes after. */
const pinned = (id: string, pose: RectPose): MoveBehavior<RectPose> => ({ onMove: () => ({ poses: new Map([[id, pose]]) }) });

describe('a snapped slot past a clamp edge', () => {
  it('is held inside it, in the preview and the commit, with every other slot moved as far', () => {
    const { scene, add, world, drag } = fixture();
    const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(150, 0, 300, 300) });
    const [a, b] = [add(box(0, 0)), add(box(20, 0))];
    const slots = new Map([[a as string, box(200, 0)], [b as string, box(295, 40)]]);
    const d = drag([a, b], [slotting(bin, slots), clampMove<RectPose>({ bounds: box(0, 0, 300, 300) })]);
    d.move(10);
    expect([world(a), world(b)]).toEqual([{ x: 195, y: 0 }, { x: 290, y: 40 }]);
    d.end(10);
    expect([world(a), world(b)]).toEqual([{ x: 195, y: 0 }, { x: 290, y: 40 }]);
    expect(scene.get(b)!.parent).toBe(bin);
  });

  it('holds an envelope\'s members with it', () => {
    const { scene, add, world, drag } = fixture();
    const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(150, 0, 300, 300) });
    const group = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: box(0, 0), dependsOn: 'children', derivePose: unionOfChildren,
    });
    const member = add(box(0, 50), group);
    const d = drag([group], [slotting(bin, new Map([[group as string, box(295, 40)]])), clampMove<RectPose>({ bounds: box(0, 0, 300, 300) })]);
    d.move(10);
    expect(world(member)).toEqual({ x: 290, y: 40 });
    d.end(10);
    expect(world(member)).toEqual({ x: 290, y: 40 });
  });
});

describe('a node a behavior pins', () => {
  it('goes back to where it started, and no further, in a clamp narrower than it', () => {
    for (const transform of [undefined, [1, 0, 0, 0] as const]) {
      const { add, world, drag } = fixture();
      const a = add(box(5, 0, 40));
      const d = drag([a], [pinned(a, box(35, 0, 40)), clampMove<RectPose>({ bounds: { ...box(0, 0, 20, 100), ...(transform ? { transform } : {}) } })]);
      d.move(100);
      expect(world(a)).toEqual({ x: 5, y: 0 });
      d.end(100);
      expect(world(a)).toEqual({ x: 5, y: 0 });
    }
  });

  it('is kept when it is let go inside the snap-back radius, wherever the pointer went', () => {
    const { scene, add, world, drag } = fixture();
    const a = add(box(0, 0));
    const d = drag([a], [pinned(a, box(2, 0)), snapBackOrDelete<RectPose>({ radius: 5, onFreeRelease: 'delete' })]);
    d.move(100);
    expect(world(a)).toEqual({ x: 2, y: 0 });
    d.end(100);
    expect(scene.get(a)).toBeDefined();
    expect(world(a)).toEqual({ x: 0, y: 0 });
  });

  it('is deleted when it is shown outside the radius with the pointer back at the press', () => {
    const { scene, add, drag } = fixture();
    const a = add(box(0, 0));
    const d = drag([a], [pinned(a, box(80, 0)), snapBackOrDelete<RectPose>({ radius: 5, onFreeRelease: 'delete' })]);
    d.move(100);
    d.end(1);
    expect(scene.get(a)).toBeUndefined();
  });

  it('is shown to the behaviors after it where it is pinned, and moves with a translation one of them answers', () => {
    const { add, world, drag } = fixture();
    const a = add(box(0, 0));
    const seen: unknown[] = [];
    const d = drag([a], [
      pinned(a, box(30, 0)),
      { onMove: (ctx, t) => { seen.push(ctx.current.get(a)); return { transform: { ...t, dx: t.dx + 4 } }; } },
      { onMove: (ctx) => { seen.push(ctx.current.get(a)); } },
    ]);
    d.move(100);
    expect(seen).toEqual([box(30, 0), box(34, 0)]);
    expect(world(a)).toEqual({ x: 34, y: 0 });
  });

  it('lands where it is shown when no behavior claims the commit, its members with it, as one undo', () => {
    const { scene, add, world, drag } = fixture();
    const [a, b] = [add(box(0, 0)), add(box(20, 0))];
    const group = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: box(0, 0), dependsOn: 'children', derivePose: unionOfChildren,
    });
    const member = add(box(0, 50), group);
    const d = drag([a, b, group], [pinned(a, { ...box(30, 0), width: 40 }), pinned(group, box(7, 70))]);
    d.move(100);
    const shown = [a, b, member].map(world);
    expect(shown).toEqual([{ x: 30, y: 0 }, { x: 120, y: 0 }, { x: 7, y: 70 }]);
    d.end(100);
    expect([a, b, member].map(world)).toEqual(shown);
    expect(scene.get(a)!.pose.width).toBe(40);
    scene.undo();
    expect([a, b, member].map(world)).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 50 }]);
  });

  it('lands where it is shown in the container a drop reparents it into, with what its frame carries', () => {
    const { scene, add, world, drag } = fixture();
    const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(150, 0, 300, 300) });
    const frame = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 40, 40) });
    const inside = add(box(5, 5), frame);
    const d = drag([frame], [pinned(frame, box(200, 20, 40, 40))], { nodeAtPoint: () => bin }, { reparentOnDrop: 'into' });
    d.move(180);
    expect(world(inside)).toEqual({ x: 205, y: 25 });
    d.end(180);
    expect(scene.get(frame)!.parent).toBe(bin);
    expect([world(frame), world(inside)]).toEqual([{ x: 200, y: 20 }, { x: 205, y: 25 }]);
  });
});
