import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '../../actions/invoker';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const down = (x: number): InputEvent => ({ kind: 'pointerdown', x, y: 0, clientX: x, clientY: 0, ...MODS });
const move = (x: number): InputEvent => ({ kind: 'pointermove', x, y: 0, clientX: x, clientY: 0, ...MODS });

const plain = () => ({ onMove: vi.fn(), onEnd: vi.fn() }) satisfies OngoingHandle;

describe('a dispatcher reentered from a handle', () => {
  it.each(['pointermove', 'pointerup'] as const)('keeps a %s with the gesture its watch replaced', (kind) => {
    const dispatcher = createDispatcher();
    const replacement = plain();
    const action = ongoingAction('drag', { kind: 'drag' }, vi.fn().mockReturnValueOnce(plain()).mockReturnValue(replacement));
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    let replace = true;
    (action.invoker as OngoingInvoker).watch = () => ({
      sampled: (trail) => {
        if (!replace || trail.length < 2) return;
        replace = false;
        dispatcher.cancelAll('cancel');
        dispatcher.handleInput(down(50), ctx);
      },
    });
    dispatcher.handleInput(down(0), ctx);
    expect(dispatcher.handleInput({ ...move(20), kind } as InputEvent, ctx)).toBe('handled');
    expect(replacement.onMove.mock.calls).toHaveLength(0);
    expect(replacement.onEnd.mock.calls).toHaveLength(0);
    expect([...dispatcher.inFlight().values()]).toEqual([replacement]);
  });

  it.each(['pointermove', 'pointerup'] as const)('keeps a %s with the gesture its coordinate mapper replaced', (kind) => {
    const dispatcher = createDispatcher();
    const old = plain();
    const replacement = plain();
    const action = ongoingAction('drag', { kind: 'drag' }, vi.fn().mockReturnValueOnce(old).mockReturnValue(replacement));
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    let replace = false;
    ctx.toLocal = (x, y) => {
      if (replace) {
        replace = false;
        dispatcher.cancelAll('cancel');
        dispatcher.handleInput(down(50), ctx);
      }
      return { x, y };
    };
    dispatcher.handleInput(down(0), ctx);
    replace = true;
    expect(dispatcher.handleInput({ ...move(20), kind } as InputEvent, ctx)).toBe('handled');
    expect(old.onMove.mock.calls).toHaveLength(0);
    expect(replacement.onEnd.mock.calls).toHaveLength(0);
    expect([...dispatcher.inFlight().values()]).toEqual([replacement]);
  });

  it('skips a drag replaced during a wheel even when both starts return the same handle', () => {
    const dispatcher = createDispatcher();
    const drag = { ...plain(), onWheel: vi.fn(() => true) };
    const held = { onWheel: () => { dispatcher.handleInput(down(50), ctx); return false; } };
    const ctx = makeCtx({ actions: makeRegistry([
      ongoingAction('drag', { kind: 'drag' }, vi.fn(() => drag)),
      ongoingAction('held', { kind: 'keyHeld', key: 'a' }, vi.fn(() => held)),
    ]) });
    dispatcher.handleInput(down(0), ctx);
    dispatcher.handleInput({ kind: 'keyHeld', phase: 'down', key: 'a', code: 'KeyA', ...MODS }, ctx);
    dispatcher.handleInput({ kind: 'wheel', deltaX: 0, deltaY: 10, x: 0, y: 0, clientX: 0, clientY: 0, ...MODS }, ctx);
    expect(drag.onWheel.mock.calls).toHaveLength(0);
  });

  it("keeps the drag a passing move's handle opened in its place", () => {
    const replacement = plain();
    const start = vi.fn();
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([ongoingAction('drag', { kind: 'drag' }, start)]) });
    const old: OngoingHandle = {
      onEnd: vi.fn(),
      onMove: () => {
        dispatcher.cancelAll('cancel');
        dispatcher.handleInput(down(50), ctx);
        return 'pass';
      },
    };
    start.mockReturnValueOnce(old).mockReturnValueOnce(replacement);
    dispatcher.handleInput(down(0), ctx);
    dispatcher.handleInput(move(20), ctx);
    expect(replacement.onEnd).not.toHaveBeenCalled();
    expect([...dispatcher.inFlight().values()]).toEqual([replacement]);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it("keeps the drag a start opened on its own pointer, canceling the handle that start returns", () => {
    const outer = plain();
    const nested = plain();
    const start = vi.fn();
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([ongoingAction('drag', { kind: 'drag' }, start)]) });
    start.mockImplementationOnce(() => {
      dispatcher.handleInput(down(5), ctx);
      return outer;
    }).mockReturnValueOnce(nested);
    dispatcher.handleInput(down(0), ctx);
    expect(outer.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect([...dispatcher.inFlight().values()]).toEqual([nested]);
    dispatcher.handleInput({ ...move(30), kind: 'pointerup' } as InputEvent, ctx);
    expect(nested.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
    expect(outer.onEnd).toHaveBeenCalledOnce();
  });

  it('leaves in flight the drag a held start opened before it threw', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const replacement = plain();
    const start = vi.fn();
    const action = ongoingAction('drag', { kind: 'drag' }, start);
    (action.invoker as OngoingInvoker).dragThresholdPx = 8;
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    start.mockImplementationOnce(() => {
      dispatcher.cancelAll('cancel');
      dispatcher.handleInput(down(50), ctx);
      throw new Error('start failed');
    }).mockReturnValueOnce(replacement);
    dispatcher.handleInput(down(0), ctx);
    dispatcher.handleInput(move(20), ctx);
    expect(dispatcher.inFlight().size).toBe(1);
    dispatcher.handleInput(move(70), ctx);
    expect(replacement.onMove).toHaveBeenCalledOnce();
    expect(replacement.onEnd).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('offers a drag no one else when the passing handle ends every gesture as it ends', () => {
    const dispatcher = createDispatcher();
    const passing: OngoingHandle = { onMove: () => 'pass', onEnd: () => { dispatcher.cancelAll('cancel'); } };
    const startNext = vi.fn().mockReturnValue(plain());
    const ctx = makeCtx({
      actions: makeRegistry([
        ongoingAction('reorder', { kind: 'drag' }, vi.fn().mockReturnValue(passing)),
        ongoingAction('move', { kind: 'drag' }, startNext),
      ]),
    });
    dispatcher.handleInput(down(0), ctx);
    dispatcher.handleInput(move(20), ctx);
    expect(startNext.mock.calls).toHaveLength(0);
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it("hands each candidate its own input's view after a nested dispatch for another view", () => {
    const dispatcher = createDispatcher();
    const hoverAt = (x: number): InputEvent => ({ kind: 'hover', x, y: 0, clientX: x, clientY: 0, ...MODS });
    const seen: unknown[] = [];
    let nested = false;
    const first = vi.fn(() => {
      if (nested) return;
      nested = true;
      dispatcher.handleInput(hoverAt(5), { ...ctx, viewId: 'B' });
    });
    const second = vi.fn((_deps: unknown, params: { viewId?: string | null }) => { seen.push(params.viewId); });
    const ctx = makeCtx({
      actions: makeRegistry([
        { id: 'first', label: 'first', defaultBinding: { kind: 'hover' }, invoker: { timing: 'immediate', run: first } },
        { id: 'second', label: 'second', defaultBinding: { kind: 'hover' }, invoker: { timing: 'immediate', run: second } },
      ]),
    });
    dispatcher.handleInput(hoverAt(0), { ...ctx, viewId: 'A' });
    expect(seen).toEqual(['B', 'A']);
  });

  describe("keeps the facts of a drag an ending handle's unsubscribe opens in its slot", () => {
    const setup = () => {
      const replacement = plain();
      const start = vi.fn();
      const dispatcher = createDispatcher();
      const ctx = makeCtx({ actions: makeRegistry([ongoingAction('drag', { kind: 'drag' }, start)]) });
      const old: OngoingHandle = { onEnd: vi.fn(), subscribe: () => () => { dispatcher.handleInput(down(50), ctx); } };
      start.mockReturnValueOnce(old).mockReturnValueOnce(replacement);
      dispatcher.handleInput(down(0), ctx);
      return { dispatcher, ctx, replacement };
    };
    const startOf = (h: ReturnType<typeof plain>) => (h.onMove.mock.calls.at(-1)?.[0] as InvocationCtx | undefined)?.drag?.start;

    it('when a release ends the drag', () => {
      const { dispatcher, ctx, replacement } = setup();
      dispatcher.handleInput({ ...move(30), kind: 'pointerup' } as InputEvent, ctx);
      dispatcher.handleInput(move(70), ctx);
      expect(startOf(replacement)).toEqual({ x: 50, y: 0 });
    });

    it('when a cancel-all ends it', () => {
      const { dispatcher, ctx, replacement } = setup();
      dispatcher.cancelAll('cancel');
      dispatcher.handleInput(move(70), ctx);
      expect(startOf(replacement)).toEqual({ x: 50, y: 0 });
    });
  });
});
