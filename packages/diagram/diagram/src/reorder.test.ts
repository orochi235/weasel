import { describe, expect, it, vi } from 'vitest';
import {
  composeRigidPose, createScene, IDENTITY_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, type RectPose,
} from '@weasel-js/core';
import { ActionDisabledReason, overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import { createReorderAction, createReorderContribution, slotsAlong, REORDER_ACTION_ID, type ReorderOptions } from './reorder';

const box = (x: number, y: number, width = 100, height = 40) => ({ x, y, width, height });

/** Three boxes in a row, 40 apart: a at 0, b at 140, c at 280. */
const SLOTS = slotsAlong('x', [
  { id: 'a', bounds: box(0, 0) },
  { id: 'b', bounds: box(140, 0) },
  { id: 'c', bounds: box(280, 10, 100, 60) },
]);

const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
for (const item of SLOTS.items) scene.add({ id: item.id as never, kind: 'mark', layer: 'main', pose: item.bounds, data: {} });

function ctx(x: number, y: number, start = { x: 20, y: 20 }): InvocationCtx {
  return {
    world: { x, y },
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    deps: { scene },
    drag: { start, current: { x, y }, delta: { x: x - start.x, y: y - start.y } },
  } as unknown as InvocationCtx;
}

function open(opts: Partial<ReorderOptions> = {}, start = { x: 20, y: 20 }): { handle: OngoingHandle; commit: ReturnType<typeof vi.fn> } {
  const commit = vi.fn();
  const action = createReorderAction({ slots: () => SLOTS, commit, ...opts });
  if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const initial = ctx(start.x, start.y, start);
  if (opts.show === 'slide') {
    const slideScene = createScene<unknown, 'main', ReturnType<typeof box>>({ systemLayers: [{ id: 'main' }] });
    return { handle: action.invoker.start({ ...initial, deps: { scene: slideScene } }), commit };
  }
  return { handle: action.invoker.start(initial), commit };
}

describe('slotsAlong', () => {
  it('puts a gap between each pair of items, halfway, spanning both', () => {
    expect(SLOTS.gaps).toEqual([
      { index: 0, a: { x: -20, y: 0 }, b: { x: -20, y: 40 } },
      { index: 1, a: { x: 120, y: 0 }, b: { x: 120, y: 40 } },
      { index: 2, a: { x: 260, y: 0 }, b: { x: 260, y: 70 } },
      { index: 3, a: { x: 400, y: 10 }, b: { x: 400, y: 70 } },
    ]);
  });

  it('runs down the y axis too', () => {
    const slots = slotsAlong('y', [{ id: 'a', bounds: box(0, 0) }, { id: 'b', bounds: box(0, 60) }]);
    expect(slots.gaps.map((g) => g.a)).toEqual([{ x: 0, y: -10 }, { x: 0, y: 50 }, { x: 0, y: 110 }]);
  });
});

describe('createReorderAction with the insertion bar', () => {
  it('takes a press only on an item’s grip', () => {
    const action = createReorderAction({
      slots: () => ({ ...SLOTS, items: SLOTS.items.map((i) => ({ ...i, grip: box(i.bounds.x, i.bounds.y, 20, 20) })) }),
      commit: () => {},
    });
    expect(action.enabled!({ scene }, { x: 150, y: 10 })).toBe(true);
    expect(action.enabled!({ scene }, { x: 190, y: 30 })).not.toBe(true);
    expect(action.enabled!({ scene }, { x: 130, y: 10 })).not.toBe(true);
  });

  it('picks up the item its slots name, wherever the press lands, and hands their sequence back', () => {
    const { handle, commit } = open({ slots: () => ({ ...SLOTS, picked: 'b', sequence: 'row' }) });
    handle.onEnd!(ctx(-200, 20), 'commit');
    expect(commit.mock.calls[0]![0]).toEqual({ id: 'b', from: 1, to: 0, order: ['b', 'a', 'c'], sequence: 'row' });
  });

  it('never picks up an item whose grip is null, but still gaps around it', () => {
    const slots = slotsAlong('x', [
      { id: 'a', bounds: box(0, 0, 10, 10), grip: null },
      { id: 'b', bounds: box(20, 0, 10, 10) },
    ]);
    const action = createReorderAction({ slots: () => slots, commit: () => {} });
    expect(action.enabled!({ scene }, { x: 5, y: 5 })).toBe(ActionDisabledReason.NotApplicable);
    expect(action.enabled!({ scene }, { x: 25, y: 5 })).toBe(true);
    expect(slots.gaps.map((g) => g.index)).toEqual([0, 1, 2]);
  });

  it('carries every id in carries under a bar drag, each by the drag offset', () => {
    const poses: Record<string, ReturnType<typeof box>> = { g: box(0, 0), m1: box(50, 100), m2: box(80, 200) };
    const carryScene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const [id, pose] of Object.entries(poses)) carryScene.add({ id: id as never, kind: 'mark', layer: 'main', pose, data: {} });
    const slots = slotsAlong('x', [{ id: 'g', bounds: box(0, 0), carries: ['g', 'm1', 'm2'] }, { id: 'b', bounds: box(140, 0) }]);
    const action = createReorderAction({ slots: () => slots, commit: () => {} });
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const start = { x: 20, y: 20 };
    const handle = action.invoker.start({ ...ctx(20, 20, start), deps: { scene: carryScene } } as InvocationCtx);
    handle.onMove!({ ...ctx(50, 20, start), deps: { scene: carryScene } } as InvocationCtx);
    expect([...handle.previewIds!()!]).toEqual(['g', 'm1', 'm2']);
    expect(handle.previewPose!('m1')).toEqual(box(80, 100));
    expect(handle.previewPose!('m2')).toEqual(box(110, 200));
    expect(handle.previewPose!('b')).toBeNull();
    expect([...handle.previewOpaqueIds!()!]).toEqual(['g', 'm1', 'm2']);
  });

  it.each([
    ['bar', RIGID_POSE_COMPOSITION, true],
    ['slide', RIGID_POSE_COMPOSITION, true],
    ['bar', IDENTITY_POSE_COMPOSITION, false],
    ['slide', IDENTITY_POSE_COMPOSITION, false],
  ] as const)('moves a carried frame and its child once with the %s preview', (show, composition, framed) => {
    const nested = createScene<unknown, 'main', RectPose>({ composition, systemLayers: [{ id: 'main' }] });
    const parent: RectPose = { ...box(0, 0), rotation: Math.PI / 2 };
    const item = box(5, 10);
    const child = box(10, 15);
    nested.add({ id: 'parent' as never, kind: 'mark', layer: 'main', pose: parent, data: {} });
    nested.add({ id: 'item' as never, parent: 'parent' as never, kind: 'mark', layer: 'main', pose: item, data: {} });
    nested.add({ id: 'child' as never, parent: 'item' as never, kind: 'mark', layer: 'main', pose: child, data: {} });
    const world = framed ? composeRigidPose(parent, item) : item;
    const slots = slotsAlong('x', [{ id: 'item', bounds: world, carries: ['item', 'child'] }]);
    const action = createReorderAction({ slots: () => slots, show, commit: vi.fn() });
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const pointer = { x: world.x + 5, y: world.y + 5 };
    const at = (dx: number) => ({ ...ctx(pointer.x + dx, pointer.y, pointer), deps: { scene: nested } });
    const handle = action.invoker.start(at(0));
    handle.onMove!(at(30));
    const pose = (id: string) => (show === 'bar' ? handle.previewPose!(id) : nested.overrides.read(id as never)?.pose) as RectPose | null | undefined;
    const moved = framed ? composeRigidPose(parent, pose('item')!) : pose('item')!;
    expect(moved.x).toBeCloseTo(world.x + 30);
    expect(moved.y).toBeCloseTo(world.y);
    expect(pose('child') ?? null).toEqual(framed ? null : { ...child, x: child.x + 30 });
    handle.onEnd!(at(30), 'cancel');
  });

  it('commits the item’s place and the gap nearest the pointer', () => {
    const { handle, commit } = open();
    handle.onMove!(ctx(250, 20));
    handle.onEnd!(ctx(250, 20), 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0]).toEqual({ id: 'a', from: 0, to: 2, order: ['b', 'a', 'c'] });
  });

  it('carries the item along the axis only, as a preview', () => {
    const { handle } = open();
    handle.onMove!(ctx(250, 90));
    expect([...handle.previewIds!()!]).toEqual(['a']);
    expect(handle.previewPose!('a')).toEqual(box(230, 0));
  });

  it('draws an insertion bar at the gap, and a refused one where the drop cannot land', () => {
    const { handle } = open({ canDrop: (m) => m.to !== 3 });
    handle.onMove!(ctx(250, 20));
    expect(overlaysOf(handle)).toEqual([{ kind: 'polyline', points: [{ x: 260, y: 0 }, { x: 260, y: 70 }], role: 'insert' }]);
    handle.onMove!(ctx(395, 20));
    expect(overlaysOf(handle)).toEqual([{ kind: 'polyline', points: [{ x: 400, y: 10 }, { x: 400, y: 70 }], role: 'refused' }]);
  });

  it('reads the last move verdict while drawing the bar and checks again at release', () => {
    const canDrop = vi.fn(() => true);
    const { handle } = open({ canDrop });
    handle.onMove!(ctx(250, 20));
    for (let i = 0; i < 3; i++) overlaysOf(handle);
    expect(canDrop).toHaveBeenCalledTimes(1);
    handle.onEnd!(ctx(250, 20), 'commit');
    expect(canDrop).toHaveBeenCalledTimes(2);
  });

  it.each(['bar', 'slide'] as const)('checks current drop permission with the %s preview', (show) => {
    for (const allowedAtRelease of [false, true]) {
      let allowed = !allowedAtRelease;
      const { handle, commit } = open({ show, canDrop: () => allowed });
      handle.onMove!(ctx(250, 20));
      overlaysOf(handle);
      allowed = allowedAtRelease;
      handle.onEnd!(ctx(250, 20), 'commit');
      expect(commit).toHaveBeenCalledTimes(allowedAtRelease ? 1 : 0);
    }
  });

  it.each(['bar', 'slide'] as const)('uses the release point for the %s preview region', (show) => {
    const { handle, commit } = open({ show, region: () => box(-50, -50, 500, 150) });
    handle.onMove!(ctx(250, 90));
    handle.onEnd!(ctx(250, 120), 'commit');
    expect(commit).not.toHaveBeenCalled();

    const unbounded = open({ show, region: () => null });
    unbounded.handle.onEnd!(ctx(250, 120), 'commit');
    expect(unbounded.commit).toHaveBeenCalledTimes(1);
  });

  it('passes the drag on once it leaves its region, and keeps it while inside', () => {
    const region = vi.fn(() => box(-50, -50, 500, 150));
    const { handle, commit } = open({ region });
    expect(region).toHaveBeenCalledWith({ scene }, SLOTS.items[0], SLOTS);
    expect(handle.onMove!(ctx(250, 90))).toBeUndefined();
    expect(handle.onMove!(ctx(250, 120))).toBe('pass');
    handle.onEnd!(ctx(250, 120), 'cancel');
    expect(commit).not.toHaveBeenCalled();
    expect(open({ region: () => null }).handle.onMove!(ctx(250, 900))).toBeUndefined();
  });

  it('does nothing on a refused drop, a drop where it was, or a cancel', () => {
    const refused = open({ canDrop: () => false });
    refused.handle.onEnd!(ctx(250, 20), 'commit');
    expect(refused.commit).not.toHaveBeenCalled();

    const still = open();
    still.handle.onMove!(ctx(110, 20));
    expect(overlaysOf(still.handle)).toEqual([]);
    still.handle.onEnd!(ctx(110, 20), 'commit');
    expect(still.commit).not.toHaveBeenCalled();

    const canceled = open();
    canceled.handle.onEnd!(ctx(250, 20), 'cancel');
    expect(canceled.commit).not.toHaveBeenCalled();
  });

  it('packs into a contribution binding a drag to the action', () => {
    const c = createReorderContribution({ slots: () => SLOTS, commit: () => {} });
    expect(c.actions!.map((a) => a.id)).toEqual([REORDER_ACTION_ID]);
    expect(c.bindings).toEqual([expect.objectContaining({ spec: expect.objectContaining({ kind: 'drag' }), actionId: REORDER_ACTION_ID })]);
  });
});

describe('createReorderAction sliding the others', () => {
  /** Three boxes down a column: a at 0 (40 tall), b at 50 (20), c at 80 (40). `a.title` travels with a. */
  function column() {
    const scene = createScene<unknown, 'main', ReturnType<typeof box>>({ systemLayers: [{ id: 'main' }] });
    const spans = { a: [0, 40], b: [50, 20], c: [80, 40] } as const;
    for (const [id, [y, h]] of Object.entries(spans)) scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: box(0, y, 100, h), data: {} });
    scene.add({ id: 'a.title' as never, kind: 'mark', layer: 'main', pose: box(10, 5, 50, 10), data: {} });
    const slots = slotsAlong('y', Object.entries(spans).map(([id, [y, h]]) => ({
      id, bounds: box(0, y, 100, h), ...(id === 'a' ? { carries: ['a', 'a.title'] } : {}),
    })));
    return { scene, slots };
  }

  function press(id: 'a' | 'c', commit = vi.fn()) {
    const { scene, slots } = column();
    const start = { x: 50, y: id === 'a' ? 20 : 100 };
    const at = (dy: number) => ({ ...ctx(start.x, start.y + dy, start), deps: { scene } }) as InvocationCtx;
    const action = createReorderAction({ slots: () => slots, show: 'slide', commit });
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = action.invoker.start(at(0));
    const ys = () => Object.fromEntries(['a', 'b', 'c', 'a.title'].map((n) => [n, scene.overrides.read(n as never)?.pose?.y]));
    return { scene, handle, at, ys, commit };
  }

  it('moves an item past each middle it crosses, the others sliding into their places', () => {
    const down = press('a');
    down.handle.onMove!(down.at(30));
    expect(down.ys()).toEqual({ a: 30, b: 50, c: 80, 'a.title': 35 });
    down.handle.onMove!(down.at(45));
    expect(down.ys()).toEqual({ a: 45, b: 0, c: 80, 'a.title': 50 });

    const up = press('c');
    up.handle.onMove!(up.at(-80));
    expect(up.ys()).toMatchObject({ a: 50, b: 100, c: 0 });
  });

  it('draws no insertion bar and previews nothing of its own', () => {
    const { handle, at } = press('a');
    handle.onMove!(at(45));
    expect(overlaysOf(handle)).toEqual([]);
    expect(handle.previewIds?.() ?? null).toBeNull();
  });

  it('commits the new order and holds the slid places until the scene changes', () => {
    const { scene, handle, at, commit } = press('a');
    handle.onMove!(at(45));
    handle.onEnd!(at(45), 'commit');
    expect(commit.mock.calls[0]![0]).toEqual({ id: 'a', from: 0, to: 2, order: ['b', 'a', 'c'] });
    expect(scene.overrides.read('b' as never)?.pose?.y).toBe(0);
    scene.add({ id: 'd' as never, kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
    expect(scene.overrides.has('b' as never)).toBe(false);
  });

  it('clears the slide preview when the commit updates the scene synchronously', () => {
    const commit = vi.fn(() => {
      scene.setPose('b' as never, box(0, 1));
    });
    const { scene, handle, at } = press('a', commit);
    handle.onMove!(at(45));
    handle.onEnd!(at(45), 'commit');
    expect(scene.overrides.has('b' as never)).toBe(false);
  });

  it('lets every place go at once on a cancel or a drop where it was', () => {
    const canceled = press('a');
    canceled.handle.onMove!(canceled.at(45));
    canceled.handle.onEnd!(canceled.at(45), 'cancel');
    expect(canceled.scene.overrides.has('b' as never)).toBe(false);
    expect(canceled.commit).not.toHaveBeenCalled();

    const still = press('a');
    still.handle.onMove!(still.at(10));
    still.handle.onEnd!(still.at(10), 'commit');
    expect(still.scene.overrides.has('a' as never)).toBe(false);
    expect(still.commit).not.toHaveBeenCalled();
  });
});
