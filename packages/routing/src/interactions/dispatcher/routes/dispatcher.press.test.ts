/** An ongoing action bound to the press itself: it starts as the button goes down and owns the pointer to its release. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import type { InvocationCtx, OngoingHandle } from '../../actions/invoker';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const press = (x = 0, pointerId = 1): InputEvent =>
  ({ kind: 'pointerdown', stage: 'press', pointerId, x, y: 0, clientX: x * 2, clientY: 0, ...MODS });
const move = (x: number, pointerId = 1): InputEvent =>
  ({ kind: 'pointermove', pointerId, x, y: 0, clientX: x * 2, clientY: 0, ...MODS });
const up = (x: number, pointerId = 1): InputEvent =>
  ({ kind: 'pointerup', pointerId, x, y: 0, clientX: x * 2, clientY: 0, ...MODS });

function held(id: string, log: string[], over: Partial<OngoingHandle> = {}, dragThresholdPx?: number): Action {
  return {
    id, label: id, defaultBinding: { kind: 'pointerDown' },
    invoker: {
      timing: 'ongoing',
      ...(dragThresholdPx !== undefined ? { dragThresholdPx } : {}),
      start: (ctx) => {
        log.push(`${id} start ${ctx.world.x} ${ctx.screen?.x}`);
        return {
          onMove: (c) => { log.push(`${id} move ${c.world.x} ${c.drag?.screenDelta?.x}`); },
          onEnd: (c, how) => { log.push(`${id} end ${c.world.x} ${how}`); },
          ...over,
        };
      },
    },
  };
}

describe('an ongoing action bound to pointerDown', () => {
  it('starts at the press, hears every move in world and client points, and ends once', () => {
    const log: string[] = [];
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([held('a', log)]) });
    expect(d.handleInput(press(), ctx)).toBe('handled');
    d.handleInput(move(1), ctx);
    d.handleInput(move(9), ctx);
    d.handleInput(up(9), ctx);
    d.handleInput(up(9), ctx);
    d.handleInput({ kind: 'pointercancel', pointerId: 1, ...MODS }, ctx);
    expect(log).toEqual(['a start 0 0', 'a move 1 2', 'a move 9 18', 'a end 9 commit']);
  });

  it('hands its moves the trail drawn since the press', () => {
    let trail: InvocationCtx['drag'];
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([held('a', [], { onEnd: (c) => { trail = c.drag; } })]) });
    for (const ev of [press(1), move(2), move(5), up(5)]) d.handleInput(ev, ctx);
    expect(trail?.start).toEqual({ x: 1, y: 0 });
    expect(trail?.points?.map((p) => p.x)).toEqual([1, 2, 5]);
  });

  it('starts there whatever drag threshold it declares', () => {
    const log: string[] = [];
    createDispatcher().handleInput(press(), makeCtx({ actions: makeRegistry([held('a', log, {}, 20)]) }));
    expect(log).toEqual(['a start 0 0']);
  });

  it('leaves the press to the next binding where it starts an empty handle, and to the one after a pass', () => {
    const log: string[] = [];
    const empty: Action = { ...held('empty', log), invoker: { timing: 'ongoing', start: () => ({}) } };
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([empty, held('a', log, { onMove: () => 'pass' }), held('b', log)]) });
    d.handleInput(press(), ctx);
    expect(log).toEqual(['a start 0 0']);
    d.handleInput(move(3), ctx);
    d.handleInput(up(3), ctx);
    expect(log).toEqual(['a start 0 0', 'a end 3 cancel', 'b start 0 0', 'b move 3 6', 'b end 3 commit']);
  });

  it('is predicted as a press would run it, and not as a drag', () => {
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([held('a', [])]) });
    expect(d.resolveOnly(press(), ctx)?.actionId).toBe('a');
    expect(d.explain(press(), ctx).fired).toBe('a');
    const { stage: _, ...drag } = press() as InputEvent & { kind: 'pointerdown' };
    expect(d.resolveOnly(drag, ctx)).toBeNull();
  });

  it('is two gestures for two pointers', () => {
    const log: string[] = [];
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([held('a', log)]) });
    for (const ev of [press(0, 1), press(5, 2), move(1, 1), up(5, 2), up(1, 1)]) d.handleInput(ev, ctx);
    expect(log).toEqual(['a start 0 0', 'a start 5 10', 'a move 1 2', 'a end 5 commit', 'a end 1 commit']);
  });

  it('leaves an immediate action bound to the press as it was: nothing in flight, the drag its own', () => {
    const run = vi.fn();
    const d = createDispatcher();
    const now: Action = { id: 'now', label: 'now', defaultBinding: { kind: 'pointerDown' }, invoker: { timing: 'immediate', run } };
    const ctx = makeCtx({ actions: makeRegistry([now]) });
    expect(d.handleInput(press(), ctx)).toBe('handled');
    expect(run).toHaveBeenCalledTimes(1);
    expect(d.inFlight().size).toBe(0);
  });
});
