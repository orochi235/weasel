/** Of several behaviors that would take one drop, the first in order has the preview as it has the release. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, effectivePose, scenePoseFrame, type DropVerdict, type LayoutStrategy, type RectPose, type ReflowTransition } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { PAGE_BForTests as PAGE_B, ON_PAGEForTests as ON_PAGE, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

/** Snaps the drag into `parentId` at `slot` wherever the pointer is past x `from`. */
const snap = (parentId: string, slot: RectPose, { dwellMs = 0, from = 0, to = Infinity } = {}) => snapToContainer<RectPose>({
  dwellMs, isInstant: () => dwellMs === 0, findTarget: (_id, x) => (x > from && x < to ? { parentId, slotPose: slot } : null),
});

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const one = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 0, 100, 100) });
  const two = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(300, 0, 100, 100) });
  const kid = scene.add({ kind: 'mark', layer: 'main', parent: two, data: {}, pose: box(0, 0) });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
  return { scene, one, two, kid, a };
}

function start(scene: unknown, id: NodeId, behaviors: unknown[], deps: object = {}, params: object = {}, press = 5) {
  const at = (x: number, y = 5): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps: { operands: { get: () => [id] }, scene, ...deps },
    drag: { start: { x: press, y: 5 }, current: { x, y }, delta: { x: x - press, y: y - 5 } },
  }) as unknown as InvocationCtx;
  const handle = (moveAction.invoker as OngoingInvoker).start(at(press), { behaviors, params } as BindingOptions) as OngoingHandle;
  return { handle, at };
}

const refusals = (handle: OngoingHandle) => [handle.overlay?.() ?? []].flat().filter((o) => o.kind === 'reason');

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('moveAction with two container snaps', () => {
  it('previews the slot of the first, which the release commits', () => {
    const { scene, one, two, a } = setup();
    const { handle, at } = start(scene, a, [snap(one, box(110, 10)), snap(two, box(310, 10))]);
    handle.onMove!(at(150));
    expect(effectivePose(scene, scene.get(a)!)).toEqual(box(110, 10));
    handle.onEnd!(at(150), 'commit');
    expect(scene.get(a)!.parent).toBe(one);
    expect(scenePoseFrame(scene as never).world(a)).toEqual(box(110, 10));
  });

  it('goes over to the first once its dwell is done, and back when the pointer leaves it', () => {
    const { scene, one, two, a } = setup();
    const { handle, at } = start(scene, a, [snap(one, box(110, 10), { dwellMs: 300, to: 200 }), snap(two, box(310, 10))]);
    const shown = () => effectivePose(scene, scene.get(a)!);
    handle.onMove!(at(150));
    expect(shown()).toEqual(box(310, 10));
    vi.advanceTimersByTime(300);
    expect(shown()).toEqual(box(110, 10));
    handle.onMove!(at(250));
    expect(shown()).toEqual(box(310, 10));
    handle.onEnd!(at(250), 'commit');
    expect(scene.get(a)!.parent).toBe(two);
  });
});

describe('moveAction with a container snap over what the built-in drops would answer', () => {
  it('makes no room in the layout container under the pointer, and settles what had been made', () => {
    const { scene, one, two, kid, a } = setup();
    const layout = {
      snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null }, childPoses: () => new Map(),
      getDropTargets: () => [{ pose: box(300, 0), origin: { x: 300, y: 0 } }], reflowPoses: () => new Map([[kid, box(350, 0)]]), commitDrop: () => [],
    } as unknown as LayoutStrategy<unknown>;
    const calls: string[] = [];
    const reflow = {
      glide: (id: string) => { calls.push(`glide:${id}`); }, settle: (id: string) => { calls.push(`settle:${id}`); }, stop: () => {}, poseOf: () => undefined,
    } as ReflowTransition;
    const { handle, at } = start(scene, a, [snap(one, box(110, 10), { from: 350 })], { layout: { getLayout: (id: string) => (id === two ? layout : null), reflow } });
    handle.onMove!(at(340));
    expect(calls).toEqual([`glide:${kid}`]);
    handle.onMove!(at(360));
    expect(calls).toEqual([`glide:${kid}`, `settle:${kid}`]);
    handle.onEnd!(at(360), 'commit');
    expect(scene.get(a)!.parent).toBe(one);
  });

  it('draws no refusal of the group under the pointer', () => {
    const { scene, one, two, a } = setup();
    const canDropInto = (parent: string): DropVerdict => (parent === two ? { refuse: 'full' } : true);
    const { handle, at } = start(scene, a, [snap(one, box(110, 10), { from: 350 })], { canDropInto, nodeAtPoint: () => two }, { reparentOnDrop: 'into' });
    handle.onMove!(at(340));
    expect(refusals(handle)).toHaveLength(1);
    handle.onMove!(at(360));
    expect(refusals(handle)).toEqual([]);
    handle.onEnd!(at(360), 'commit');
    expect(scene.get(a)!.parent).toBe(one);
  });

  it('draws no refusal of the page under the pointer', () => {
    const { scene } = pagedScene({ pasteboard: false });
    const group = scene.add({ kind: 'group', layer: 'ink', pose: { x: 0, y: 200, width: 50, height: 50 }, data: {} } as never) as NodeId;
    const canDropInto = (parent: string): DropVerdict => (parent === PAGE_B ? { refuse: 'full' } : true);
    const drag = (behaviors: unknown[]) => {
      const { handle, at } = start(scene, ON_PAGE, behaviors, { canDropInto, nodeAtPoint: () => null }, {}, 95);
      handle.onMove!(at(135, 5));
      const drawn = refusals(handle).length;
      handle.onEnd!(at(135, 5), 'cancel');
      return drawn;
    };
    expect(drag([])).toBe(1);
    expect(drag([snap(group, box(10, 210))])).toBe(0);
  });
});
