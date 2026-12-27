/** A dragged node removed mid-drag is left out of a container snap, a delete, and a clone's copies. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, type RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { moveAction } from './action';
import { cloneAction } from '../clone/action';
import { snapToContainer } from './behaviors/snapToContainer';
import { snapBackOrDelete } from './behaviors/snapBackOrDelete';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function drag(kind: 'move' | 'clone') {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 0, 100, 100) });
  const pair = [box(0, 0), box(0, 20)].map((pose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose }));
  const slots = new Map([[pair[0]!, box(110, 10)], [pair[1]!, box(130, 10)]]);
  const behaviors = [
    snapToContainer<RectPose>({
      dwellMs: 0, isInstant: () => true,
      findTarget: (id, x) => (x > 100 && x < 200 ? { parentId: bin, slotPose: slots.get(id as NodeId)! } : null),
    }),
    snapBackOrDelete<RectPose>({ radius: 5, onFreeRelease: 'delete' }),
  ];
  let selected: NodeId[] = [...pair];
  const operands = { get: () => selected, set: (ids: NodeId[]) => { selected = ids; } };
  const at = (x: number): InvocationCtx => ({
    world: { x, y: 5 }, screen: { x, y: 5 }, modifiers: MODS, deps: { operands, scene },
    drag: { start: { x: 5, y: 5 }, current: { x, y: 5 }, delta: { x: x - 5, y: 0 } },
  }) as unknown as InvocationCtx;
  const action = kind === 'move' ? moveAction : cloneAction;
  const handle = (action.invoker as OngoingInvoker).start(at(5), {
    behaviors: kind === 'move' ? behaviors : behaviors.map((b) => b.clone!),
  } as BindingOptions) as OngoingHandle;
  return { scene, bin, pair, slots, handle, at };
}

describe.each(['move', 'clone'] as const)('a %s with a dragged node removed over a container snap', (kind) => {
  it.each([['first', 0], ['second', 1]])('lands the other in its slot when the %s is gone, before or after a further move', (_, gone) => {
    for (const further of [false, true]) {
      const { scene, bin, pair, slots, handle, at } = drag(kind);
      handle.onMove!(at(150));
      scene.remove(pair[gone]!);
      if (further) handle.onMove!(at(151));
      handle.onEnd!(at(further ? 151 : 150), 'commit');
      const kids = scene.childrenOf(bin);
      expect(kids).toHaveLength(1);
      const slot = slots.get(pair[1 - gone]!)!;
      expect(scene.get(kids[0]!)!.pose).toEqual({ ...slot, x: slot.x - 100 });
    }
  });

  it('lands nothing when both are gone', () => {
    const { scene, bin, pair, handle, at } = drag(kind);
    handle.onMove!(at(150));
    for (const id of pair) scene.remove(id);
    expect(() => handle.onEnd!(at(150), 'commit')).not.toThrow();
    expect(scene.childrenOf(bin)).toEqual([]);
  });
});

describe('a move with a dragged node removed, released away', () => {
  it('deletes only the nodes still there', () => {
    const { scene, pair, handle, at } = drag('move');
    handle.onMove!(at(60));
    scene.remove(pair[0]!);
    const entries = scene.historyEntries().length;
    handle.onEnd!(at(60), 'commit');
    expect(scene.get(pair[1]!)).toBeUndefined();
    expect(scene.historyEntries().length).toBe(entries + 1);
    scene.undo();
    expect(scene.get(pair[0]!)).toBeUndefined();
    expect(scene.get(pair[1]!)).toBeDefined();
  });
});
