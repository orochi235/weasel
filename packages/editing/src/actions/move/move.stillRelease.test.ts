/** A release with the pointer where the last move left it is judged against the scene and constraints as they are then. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, scenePoseFrame, type DropVerdict, type LayoutStrategy, type MoveBehavior, type RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import { moveAction } from './action';
import { cloneAction } from '../clone/action';
import { clampMove } from './behaviors/clampMove';
import { snapToContainer } from './behaviors/snapToContainer';
import { snapBackOrDelete } from './behaviors/snapBackOrDelete';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

afterEach(() => { vi.useRealTimers(); });

/** Drags `pair` to (150, 5) and holds; `release` lets go there. */
function held(kind: 'move' | 'clone', behaviors: (bin: NodeId, pair: NodeId[]) => MoveBehavior<RectPose>[], deps: object = {}) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 0, 100, 100) });
  const pair = [box(0, 0), box(0, 20)].map((pose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose }));
  let selected: NodeId[] = [...pair];
  const operands = { get: () => selected, set: (ids: NodeId[]) => { selected = ids; } };
  const at = (x: number): InvocationCtx => ({
    world: { x, y: 5 }, screen: { x, y: 5 }, modifiers: MODS, deps: { operands, scene, ...deps },
    drag: { start: { x: 5, y: 5 }, current: { x, y: 5 }, delta: { x: x - 5, y: 0 } },
  }) as unknown as InvocationCtx;
  const list = behaviors(bin, pair);
  const handle = ((kind === 'move' ? moveAction : cloneAction).invoker as OngoingInvoker).start(at(5), {
    behaviors: kind === 'move' ? list : list.flatMap((b) => b.clone ?? []),
  } as BindingOptions) as OngoingHandle;
  handle.onMove!(at(150));
  const world = (id: NodeId) => scenePoseFrame(scene as never).world(id);
  return { scene, bin, pair, world, handle, at, selected: () => selected, release: () => handle.onEnd!(at(150), 'commit') };
}

const snap = (bin: NodeId, slotOf: (id: string) => RectPose): MoveBehavior<RectPose> =>
  snapToContainer<RectPose>({ dwellMs: 0, isInstant: () => true, findTarget: (id) => ({ parentId: bin, slotPose: slotOf(id) }) });
const back = snapBackOrDelete<RectPose>({ radius: 1, onFreeRelease: 'snap-back' });

describe('a release where the pointer already was', () => {
  it('clamps to the bounds as they are now', () => {
    let width = 500;
    const { pair, world, release } = held('move', () => [clampMove<RectPose>({ bounds: () => ({ x: 0, y: 0, width, height: 500 }) })]);
    width = 100;
    release();
    expect(world(pair[0]!)).toEqual(box(90, 0));
  });

  it('gives every node the slot its container has for it now', () => {
    let shift = 0;
    const { scene, bin, pair, world, release } = held('move', (into, ids) => [snap(into, (id) => box((id === ids[0] ? 110 : 130) + shift, 10))]);
    shift = 5;
    release();
    expect(pair.map(world)).toEqual([box(115, 10), box(135, 10)]);
    expect(scene.childrenOf(bin)).toEqual(pair);
  });

  describe.each(['move', 'clone'] as const)('over a snapped container, on a %s', (kind) => {
    it.each([
      ['removed', (f: { scene: ReturnType<typeof held>['scene']; bin: NodeId }) => { f.scene.remove(f.bin); }],
      ['hidden', (f) => { f.scene.setHidden(f.bin, true); }],
      ['locked', (f) => { f.scene.setLocked(f.bin, true); }],
    ] as [string, (f: { scene: ReturnType<typeof held>['scene']; bin: NodeId }) => void][])('follows the free-release policy once it is %s', (_, change) => {
      const f = held(kind, (bin) => [snap(bin, () => box(110, 10)), back]);
      change(f);
      const before = f.scene.roots.length;
      f.release();
      expect(f.pair.map(f.world)).toEqual([box(0, 0), box(0, 20)]);
      expect(f.scene.roots).toHaveLength(before);
      expect(f.selected()).toEqual(f.pair);
    });

    it('lands nothing in one canDropInto turns away', () => {
      const canDropInto = (): DropVerdict => false;
      const f = held(kind, (bin) => [snap(bin, () => box(110, 10)), back], { canDropInto });
      f.release();
      expect(f.scene.childrenOf(f.bin)).toEqual([]);
      expect(f.pair.map(f.world)).toEqual([box(0, 0), box(0, 20)]);
    });
  });

  it('drops into a layout container that has stopped refusing', () => {
    let full = true;
    const free = {
      snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
      childPoses: () => new Map(),
      getDropTargets: () => [{ pose: box(110, 10), origin: { x: 110, y: 10 } }],
      reflowPoses: () => new Map(),
      commitDrop: (_c: unknown, _k: unknown, { members }: { members: readonly { id: string; originPose: RectPose; pose: RectPose }[] }) =>
        members.map((m) => ops.setPose<RectPose>({ id: m.id, from: m.originPose, to: m.pose, label: 'Drop' })),
    } as unknown as LayoutStrategy<unknown>;
    let bin: NodeId | undefined;
    const canDropInto = (parent: string): DropVerdict => (parent === bin && full ? { refuse: 'full' } : true);
    const f = held('move', (into) => { bin = into; return []; }, {
      canDropInto, layout: { getLayout: (id: string) => (id === bin ? free : null) },
    });
    expect(f.handle.overlay?.()).not.toBeNull();
    full = false;
    f.release();
    expect(f.scene.childrenOf(f.bin)).toEqual(f.pair);
  });

  it('is judged at the last move when it has no point of its own', () => {
    for (const end of ['cancelAll', 'unseen'] as const) {
      let width = 500;
      const { pair, world, handle, at } = held('move', () => [clampMove<RectPose>({ bounds: () => ({ x: 0, y: 0, width, height: 500 }) })]);
      width = 100;
      handle.onEnd!((end === 'unseen' ? { ...at(400), unseenRelease: true } : { ...at(0), drag: undefined }) as InvocationCtx, 'commit');
      expect(world(pair[0]!)).toEqual(box(90, 0));
    }
  });
});
