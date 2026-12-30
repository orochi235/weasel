import type { MutableGestureContext } from '../../mutableGestureContext';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { snapToContainer } from './snapToContainer';
import type { GestureContext, GroupTransform, MoveBehavior, SnapTarget } from '@weasel-js/core/engine';
import { moveEndForTests as moveEnd } from '@weasel-js/core/test-seams';
import * as coreOps from '@weasel-js/core/ops';

const tt = (dx: number, dy: number): GroupTransform => ({ kind: 'translate', dx, dy });

interface Pose { x: number; y: number }

type TestContext = MutableGestureContext<GestureContext<Pose>> & { origin: Map<string, Pose>; current: Map<string, Pose> };

function makeCtx(): TestContext {
  return {
    draggedIds: ['p1'],
    origin: new Map([['p1', { x: 0, y: 0 }]]),
    current: new Map([['p1', { x: 1, y: 1 }]]),
    snap: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    pointer: { worldX: 5, worldY: 5, clientX: 100, clientY: 100 },
    view: null,
    offset: (from, to) => ({ dx: to.x - from.x, dy: to.y - from.y }),
    adapter: { getParent: (id: string) => (id === 'oldParent' ? null : 'oldParent'), getPose: () => ({ x: 0, y: 0 }), getNode: (id: string) => ({ id }) } as any,
    scratch: {},
  };
}

/** A `MoveEnd` whose translate is the action's for a plain pose: from where
 *  each node started to where the drag put it. */
const translating = (ctx: GestureContext<Pose>) =>
  moveEnd((ids) => [...ids].map((id) =>
    coreOps.setPose<Pose>({ id, from: ctx.origin.get(id)!, to: ctx.current.get(id)!, label: 'Move' })));

/** Runs `b` for one move and leaves `current` where the action's frame would: at the poses it answered. */
function show(b: MoveBehavior<Pose>, ctx: TestContext, t: GroupTransform) {
  const r = b.onMove!(ctx, t);
  ctx.current = new Map([...ctx.current, ...(r?.poses ?? [])]);
  return r;
}

describe('snapToContainer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sets snap state immediately when findTarget returns instant=true', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 }, metadata: { instant: true } };
    const findTarget = vi.fn().mockReturnValue(target);
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget, isInstant: (t) => (t.metadata as any)?.instant });
    const ctx = makeCtx();
    const result = show(b, ctx, tt(1, 1));
    expect(result).toEqual({ transform: tt(2, 3), poses: new Map([['p1', { x: 2, y: 3 }]]), snap: target });
  });

  it('does not snap until dwell elapses', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const findTarget = vi.fn().mockReturnValue(target);
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget });
    const ctx = makeCtx();
    const r1 = show(b, ctx, tt(1, 1));
    expect(r1).toBeUndefined();
    vi.advanceTimersByTime(499);
    const r2 = show(b, ctx, tt(1, 1));
    expect(r2).toBeUndefined();
  });

  it('snaps after dwell elapses on next onMove call', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const findTarget = vi.fn().mockReturnValue(target);
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(500);
    const r = show(b, ctx, tt(1, 1));
    expect(r).toMatchObject({ transform: tt(2, 3), snap: target });
  });

  it('waits out a dwell longer than one timer holds, and never snaps on an infinite one', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    for (const dwellMs of [2 ** 31, Infinity]) {
      const b = snapToContainer<Pose>({ dwellMs, findTarget: () => target });
      const ctx = makeCtx();
      show(b, ctx, tt(1, 1));
      vi.advanceTimersByTime(1);
      expect(show(b, ctx, tt(1, 1))).toBeUndefined();
    }
  });

  it('withdraws the snap it announced when the drag leaves the container', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const findTarget = vi.fn().mockReturnValueOnce(target).mockReturnValueOnce(target).mockReturnValue(null);
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(500);
    expect(show(b, ctx, tt(1, 1))).toMatchObject({ snap: target });
    expect(show(b, ctx, tt(40, 40))).toEqual({ snap: null });
    expect(show(b, ctx, tt(41, 41))).toBeUndefined();
  });

  it('moving away from target before dwell cancels timer', () => {
    const target1: SnapTarget<Pose> = { parentId: 'box1', slotPose: { x: 2, y: 3 } };
    const findTarget = vi.fn().mockReturnValueOnce(target1).mockReturnValueOnce(null).mockReturnValue(target1);
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(200);
    show(b, ctx, tt(10, 10));
    vi.advanceTimersByTime(500);
    expect(show(b, ctx, tt(1, 1))).toBeUndefined();
  });

  it('onEnd emits [TransformOp, ReparentOp] when snapped to a new parent', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => target });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(0);
    show(b, ctx, tt(1, 1));
    const ops = b.onEnd!(ctx, moveEnd()) as any[];
    expect(ops.map((op) => op.name)).toEqual(['transform', 'reparent']);
    expect(ops[0].args).toMatchObject({ id: 'p1', to: { x: 2, y: 3 } });
    expect(ops[1].args).toMatchObject({ id: 'p1', toParentId: 'box' });
  });

  it('onEnd emits only TransformOp when snapped target equals old parent', () => {
    const target: SnapTarget<Pose> = { parentId: 'oldParent', slotPose: { x: 2, y: 3 } };
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => target });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(0);
    b.onMove!(ctx, tt(1, 1));
    const ops = b.onEnd!(ctx, moveEnd());
    expect(ops!.length).toBe(1);
  });

  it('onEnd gives every dragged node its own slot in the snapped container', () => {
    const slots: Record<string, Pose> = { p1: { x: 2, y: 3 }, p2: { x: 12, y: 3 } };
    const findTarget = (id: string): SnapTarget<Pose> | null =>
      slots[id] ? { parentId: 'box', slotPose: slots[id] } : null;
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget, isInstant: () => true });
    const ctx = makeCtx();
    ctx.draggedIds = ['p1', 'p2', 'p3'];
    ctx.origin.set('p2', { x: 20, y: 0 }).set('p3', { x: 40, y: 0 });
    ctx.current.set('p2', { x: 21, y: 1 }).set('p3', { x: 41, y: 1 });
    ctx.adapter = { ...ctx.adapter, getParent: (id: string) => (id === 'p2' ? 'box' : id === 'oldParent' || id === 'box' ? null : 'oldParent') } as any;
    show(b, ctx, tt(1, 1));
    const ops = b.onEnd!(ctx, translating(ctx)) as any[];
    const moves = ops.filter((op) => op.name === 'transform').map((op) => [op.args.id, op.args.to]);
    // p3 has no slot of its own, so it lands where the preview showed it.
    expect(moves).toEqual([['p1', { x: 2, y: 3 }], ['p2', { x: 12, y: 3 }], ['p3', { x: 41, y: 1 }]]);
    const reparents = ops.filter((op) => op.name === 'reparent').map((op) => [op.args.id, op.args.toParentId]);
    expect(reparents).toEqual([['p1', 'box'], ['p3', 'box']]);
  });

  it.each([['an instant container', true], ['a dwelled one', false]])('follows the slot under the pointer in %s', (_, instant) => {
    const findTarget = (_id: string, x: number): SnapTarget<Pose> => ({ parentId: 'box', slotPose: { x: x < 10 ? 2 : 12, y: 3 } });
    const b = snapToContainer<Pose>({ dwellMs: 500, findTarget, isInstant: () => instant });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    ctx.pointer = { ...ctx.pointer, worldX: 15 };
    show(b, ctx, tt(1, 1));
    vi.advanceTimersByTime(500);
    expect(show(b, ctx, tt(1, 1))).toMatchObject({ snap: { slotPose: { x: 12, y: 3 } } });
    ctx.pointer = { ...ctx.pointer, worldX: 5 };
    expect(show(b, ctx, tt(1, 1))).toMatchObject({ snap: { slotPose: { x: 2, y: 3 } } });
    ctx.pointer = { ...ctx.pointer, worldX: 15 };
    show(b, ctx, tt(1, 1));
    const ops = b.onEnd!(ctx, moveEnd()) as any[];
    expect(ops[0].args).toMatchObject({ id: 'p1', to: { x: 12, y: 3 } });
  });

  it('lands a node a later behavior moved off its slot where it is shown', () => {
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => ({ parentId: 'box', slotPose: { x: 2, y: 3 } }), isInstant: () => true });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    ctx.current.set('p1', { x: 1, y: 3 });
    expect((b.onEnd!(ctx, moveEnd()) as any[])[0].args).toMatchObject({ id: 'p1', to: { x: 1, y: 3 } });
  });

  it('undoes a snap to the pose the document held, not where a glide showed the node', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => target, isInstant: () => true });
    const ctx = makeCtx();
    ctx.origin.set('p1', { x: 7, y: 7 });
    ctx.adapter = { ...ctx.adapter, getPose: () => ({ x: 4, y: 4 }) } as any;
    show(b, ctx, tt(1, 1));
    const ops = b.onEnd!(ctx, moveEnd()) as any[];
    expect(ops[0].args).toMatchObject({ id: 'p1', from: { x: 4, y: 4 }, to: { x: 2, y: 3 } });
  });

  it('withdraws a snap whose container was removed before the release', () => {
    const target: SnapTarget<Pose> = { parentId: 'box', slotPose: { x: 2, y: 3 } };
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => target, isInstant: () => true });
    const ctx = makeCtx();
    show(b, ctx, tt(1, 1));
    ctx.adapter = { ...ctx.adapter, getNode: (id: string) => (id === 'box' ? undefined : { id }) } as any;
    expect(b.onEnd!(ctx, moveEnd())).toBeUndefined();
  });

  it('leaves another snap behavior\'s target to that behavior while its own dwell runs', () => {
    const dwelled = snapToContainer<Pose>({ dwellMs: 500, findTarget: () => ({ parentId: 'slow', slotPose: { x: 9, y: 9 } }) });
    const instant = snapToContainer<Pose>({ dwellMs: 500, findTarget: () => ({ parentId: 'box', slotPose: { x: 2, y: 3 } }), isInstant: () => true });
    const ctx = makeCtx();
    dwelled.onMove!(ctx, tt(1, 1));
    // The frame records the snap the later behavior announced, as the move's fold does.
    ctx.snap = (show(instant, ctx, tt(1, 1)) as { snap: SnapTarget<Pose> }).snap;
    expect(dwelled.onEnd!(ctx, moveEnd())).toBeUndefined();
    const ops = instant.onEnd!(ctx, moveEnd()) as any[];
    expect(ops[0].args).toMatchObject({ id: 'p1', to: { x: 2, y: 3 } });
  });

  it('asks findTarget nothing more, and stops its dwell, once an earlier behavior has the commit', () => {
    const findTarget = vi.fn((id: string): SnapTarget<Pose> => ({ parentId: 'box', slotPose: { x: id === 'p1' ? 2 : 12, y: 3 } }));
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget, isInstant: () => true });
    const ctx = makeCtx();
    ctx.draggedIds = ['p1', 'p2'];
    b.onMove!(ctx, tt(1, 1));
    findTarget.mockClear();
    expect(b.onEnd!(ctx, { ...moveEnd(), answered: true })).toBeUndefined();
    expect(b.clone!.onEnd!(ctx, { answered: true, copyOps: () => { throw new Error('asked'); } })).toBeUndefined();
    expect(findTarget).not.toHaveBeenCalled();
  });

  it('onEnd defers (returns undefined) when no snap is active', () => {
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => null });
    const ctx = makeCtx();
    expect(b.onEnd!(ctx, moveEnd())).toBeUndefined();
  });

  it.each([['the dragged node itself', 'p1'], ['a descendant of it', 'inner']])('refuses to drop into %s', (_, parentId) => {
    const parents: Record<string, string | null> = { p1: 'oldParent', inner: 'box', box: 'p1', oldParent: null };
    const target: SnapTarget<Pose> = { parentId, slotPose: { x: 2, y: 3 } };
    const b = snapToContainer<Pose>({ dwellMs: 0, findTarget: () => target, isInstant: () => true });
    const ctx = { ...makeCtx(), adapter: { getParent: (id: string) => parents[id] ?? null, getNode: () => undefined } as any };
    expect(show(b, ctx, tt(1, 1))).toBeUndefined();
    expect(b.onEnd!({ ...ctx, snap: target }, moveEnd())).toBeUndefined();
  });
});
