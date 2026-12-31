import { describe, expect, it, vi } from 'vitest';
import type { DragSample, DragWatch, InvocationCtx, OngoingHandle, OngoingInvoker } from '../../actions/invoker';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const at = (kind: 'pointerdown' | 'pointermove' | 'pointerup', x: number): InputEvent => ({
  kind, x, y: 0, clientX: x, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
} as InputEvent);

/** A watch recording the trail's length each time it is told, and what it was opened with. */
function recorder() {
  const told: number[] = [];
  const opened: InvocationCtx[] = [];
  const watch: DragWatch = { sampled: (trail: readonly DragSample[]) => { told.push(trail.length); } };
  return { told, opened, watch, open: (ctx: InvocationCtx) => { opened.push(ctx); return watch; } };
}

function setup(handle: OngoingHandle, thresholdPx?: number) {
  const rec = recorder();
  const start = vi.fn((_ctx: InvocationCtx) => handle);
  const action = ongoingAction('probe', { kind: 'drag' }, start);
  const invoker = action.invoker as OngoingInvoker;
  invoker.watch = rec.open;
  if (thresholdPx !== undefined) invoker.dragThresholdPx = thresholdPx;
  const dispatcher = createDispatcher();
  const ctx = makeCtx({ actions: makeRegistry([action]) });
  return { ...rec, start, send: (e: InputEvent) => dispatcher.handleInput(e, ctx) };
}

describe("an ongoing action's drag watch", () => {
  it.each(['watch', 'sampled'])('spends the press when %s cancels it', (phase) => {
    const dispatcher = createDispatcher();
    const start = vi.fn(() => ({ onEnd: vi.fn() }));
    const action = ongoingAction('probe', { kind: 'drag' }, start);
    (action.invoker as OngoingInvoker).watch = () => {
      if (phase === 'watch') dispatcher.cancelAll('cancel');
      return { sampled: () => { if (phase === 'sampled') dispatcher.cancelAll('cancel'); } };
    };
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    expect(dispatcher.handleInput(at('pointerdown', 100), ctx)).toBe('handled');
    expect(start).not.toHaveBeenCalled();
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it('opens at the press, before a threshold starts the action, and hears every sample to the release', () => {
    const { told, opened, start, send, watch } = setup({ onEnd: vi.fn() }, 8);
    send(at('pointerdown', 100));
    expect(opened).toHaveLength(1);
    expect(told).toEqual([1]);
    send(at('pointermove', 103));
    expect(start).not.toHaveBeenCalled();
    expect(told).toEqual([1, 2]);
    send(at('pointermove', 120));
    expect(start).toHaveBeenCalledOnce();
    expect(start.mock.calls[0]![0].drag?.watch).toBe(watch);
    send(at('pointermove', 130));
    send(at('pointerup', 140));
    expect(told).toEqual([1, 2, 3, 4, 5]);
  });

  it('hears moves a handle with no onMove never sees, and reaches its onEnd', () => {
    const onEnd = vi.fn();
    const { told, send, watch } = setup({ onEnd });
    send(at('pointerdown', 0));
    send(at('pointermove', 10));
    send(at('pointermove', 20));
    send(at('pointerup', 20));
    // The release ends where the last move did, so it adds no sample.
    expect(told).toEqual([1, 2, 3]);
    expect((onEnd.mock.calls[0]![0] as InvocationCtx).drag?.watch).toBe(watch);
  });

  it("opens the taker's watch at a hand-off with the passer's, and the trail drawn so far", () => {
    const first = recorder();
    const second = recorder();
    const passer = ongoingAction('first', { kind: 'drag' }, vi.fn(() => ({
      onMove: (c: InvocationCtx) => (c.world.x > 50 ? 'pass' as const : undefined), onEnd: vi.fn(),
    })));
    (passer.invoker as OngoingInvoker).watch = first.open;
    const taker = ongoingAction('second', { kind: 'drag' }, vi.fn(() => ({ onMove: vi.fn(), onEnd: vi.fn() })));
    (taker.invoker as OngoingInvoker).watch = second.open;
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([passer, taker]) });
    dispatcher.handleInput(at('pointerdown', 10), ctx);
    dispatcher.handleInput(at('pointermove', 30), ctx);
    dispatcher.handleInput(at('pointermove', 60), ctx);
    expect(second.opened[0]!.drag?.watch).toBe(first.watch);
    expect(second.told).toEqual([3]);
    dispatcher.handleInput(at('pointermove', 70), ctx);
    expect(second.told).toEqual([3, 4]);
    expect(first.told).toEqual([1, 2, 3]);
  });

  it('lets a drag go on when its watch throws', () => {
    const onMove = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const action = ongoingAction('throws', { kind: 'drag' }, vi.fn(() => ({ onMove, onEnd: vi.fn() })));
    (action.invoker as OngoingInvoker).watch = () => ({ sampled: () => { throw new Error('watch'); } });
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    dispatcher.handleInput(at('pointerdown', 0), ctx);
    dispatcher.handleInput(at('pointermove', 10), ctx);
    expect(onMove).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
