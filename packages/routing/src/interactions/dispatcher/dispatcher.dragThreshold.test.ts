import { describe, expect, it, vi } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '../actions/invoker';
import { createDispatcher } from './dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from './testing/dispatcherStubs';

const at = (kind: 'pointerdown' | 'pointermove' | 'pointerup', clientX: number): InputEvent => ({
  kind, x: clientX, y: 0, clientX, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
} as InputEvent);

/** A drag action declaring `actionPx`, bound with `bindingOpts`, run through a dispatcher. */
function setup(actionPx: number | undefined, bindingOpts?: BindingOptions) {
  const handle = { kind: 'probe', onMove: vi.fn(), onEnd: vi.fn(), overlay: vi.fn(() => null) };
  const start = vi.fn((_ctx: InvocationCtx) => handle);
  const action = ongoingAction('probe', bindingOpts ? [{ spec: { kind: 'drag' }, opts: bindingOpts }] : { kind: 'drag' }, start);
  if (actionPx !== undefined) (action.invoker as OngoingInvoker).dragThresholdPx = actionPx;
  const dispatcher = createDispatcher();
  const ctx = makeCtx({ actions: makeRegistry([action]) });
  return { handle, start, send: (e: InputEvent) => dispatcher.handleInput(e, ctx), dispatcher };
}

describe("an action's drag threshold", () => {
  it('holds start until the drag travels that far, then starts it from the press and feeds it the move', () => {
    const { handle, start, send } = setup(8);
    expect(send(at('pointerdown', 100))).toBe('handled');
    send(at('pointermove', 105));
    expect(start).not.toHaveBeenCalled();
    send(at('pointermove', 109));
    expect(start).toHaveBeenCalledOnce();
    expect(start.mock.calls[0]![0].world).toEqual({ x: 100, y: 0 });
    expect(handle.onMove).toHaveBeenCalledOnce();
    expect(handle.onMove.mock.calls[0]![0].world).toEqual({ x: 109, y: 0 });
    send(at('pointerup', 109));
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
  });

  it('ends a drag released short of it without ever starting the action', () => {
    const { handle, start, send, dispatcher } = setup(8);
    send(at('pointerdown', 100));
    send(at('pointermove', 106));
    expect(dispatcher.inFlight().size).toBe(1);
    send(at('pointerup', 106));
    expect(start).not.toHaveBeenCalled();
    expect(handle.onEnd).not.toHaveBeenCalled();
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it("answers nothing of the action's handle until it starts", () => {
    const { send, dispatcher } = setup(8);
    send(at('pointerdown', 100));
    const held = [...dispatcher.inFlight().values()][0]!;
    expect(held.overlay).toBeUndefined();
    expect('overlay' in held).toBe(false);
    send(at('pointermove', 120));
    expect(held.kind).toBe('probe');
    expect('overlay' in held).toBe(true);
  });

  it("takes a binding's threshold over the action's", () => {
    const { start, send } = setup(8, { dragThresholdPx: 20 });
    send(at('pointerdown', 100));
    send(at('pointermove', 110));
    expect(start).not.toHaveBeenCalled();
    send(at('pointermove', 120));
    expect(start).toHaveBeenCalledOnce();
  });

  it('starts at once when nothing declares one', () => {
    const { start, send } = setup(undefined);
    send(at('pointerdown', 100));
    expect(start).toHaveBeenCalledOnce();
  });

  it('passes the drag on when the action, started past it, declines', () => {
    const declineStart = vi.fn(() => ({}));
    const declines = ongoingAction('declines', { kind: 'drag' }, declineStart);
    (declines.invoker as OngoingInvoker).dragThresholdPx = 8;
    const taker = { onMove: vi.fn(), onEnd: vi.fn() };
    const takes = ongoingAction('takes', { kind: 'drag' }, vi.fn(() => taker));
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([declines, takes]) });
    const send = (e: InputEvent) => dispatcher.handleInput(e, ctx);
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(declineStart).toHaveBeenCalledOnce();
    expect(taker.onMove).toHaveBeenCalledOnce();
    send(at('pointerup', 120));
    expect(taker.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it('ends the drag when the start it held throws, logging once and never starting again', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handle, start, send, dispatcher } = setup(8);
    start.mockImplementationOnce(() => { throw new Error('start failed'); });
    send(at('pointerdown', 100));
    expect(() => send(at('pointermove', 120))).not.toThrow();
    expect(error).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"probe" threw on start'), expect.any(Error));
    expect(dispatcher.inFlight().size).toBe(0);
    send(at('pointermove', 140));
    send(at('pointerup', 140));
    expect(start).toHaveBeenCalledOnce();
    expect(handle.onEnd).not.toHaveBeenCalled();

    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(start).toHaveBeenCalledTimes(2);
    send(at('pointerup', 120));
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
    error.mockRestore();
  });

  it('cancels the handle a held start returns after ending every gesture itself', () => {
    const { handle, start, send, dispatcher } = setup(8);
    start.mockImplementationOnce(() => { dispatcher.cancelAll('cancel'); return handle; });
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(handle.onMove).not.toHaveBeenCalled();
    expect(handle.onEnd).toHaveBeenCalledOnce();
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it("hears the subscribe of the handle a held start returns", () => {
    const { handle, send, dispatcher } = setup(8);
    let shown: (() => void) | null = null;
    const off = vi.fn();
    Object.assign(handle, { subscribe: (changed: () => void) => { shown = changed; return off; } });
    const seen = vi.fn();
    dispatcher.subscribe(seen);
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    seen.mockClear();
    expect(shown).not.toBeNull();
    shown!();
    expect(seen).toHaveBeenCalled();
    send(at('pointerup', 120));
    expect(off).toHaveBeenCalledOnce();
  });

  it('measures the threshold in client pixels on a scaled surface', () => {
    const handle = { onMove: vi.fn(), onEnd: vi.fn() };
    const start = vi.fn(() => handle);
    const action = ongoingAction('probe', { kind: 'drag' }, start);
    (action.invoker as OngoingInvoker).dragThresholdPx = 20;
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([action]), toLocal: (x, y) => ({ x: x / 2, y: y / 2 }) });
    dispatcher.handleInput(at('pointerdown', 100), ctx);
    dispatcher.handleInput(at('pointermove', 121), ctx);
    expect(start).toHaveBeenCalledOnce();
  });

  it('starts at the first move of a drag that carries no client point to measure', () => {
    const { handle, start, send } = setup(8);
    const bare = (kind: 'pointerdown' | 'pointermove' | 'pointerup', x: number): InputEvent =>
      ({ kind, x, y: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false } as InputEvent);
    send(bare('pointerdown', 100));
    expect(start).not.toHaveBeenCalled();
    send(bare('pointermove', 101));
    expect(start).toHaveBeenCalledOnce();
    expect(handle.onMove).toHaveBeenCalledOnce();
    send(bare('pointerup', 101));
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
  });

  it('starts, moves and commits the action on a release that first crosses it', () => {
    const { handle, start, send } = setup(10);
    send(at('pointerdown', 100));
    send(at('pointermove', 108));
    send(at('pointerup', 112));
    expect(start).toHaveBeenCalledOnce();
    expect(handle.onMove).toHaveBeenCalledOnce();
    expect(handle.onMove.mock.calls[0]![0].world).toEqual({ x: 112, y: 0 });
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
  });

  it("puts the point of a release that first crosses it on the trail the action's move and end hear", () => {
    const { handle, send } = setup(10);
    send(at('pointerdown', 100));
    send(at('pointermove', 108));
    send(at('pointerup', 112));
    const xs = (ctx: InvocationCtx) => ctx.drag?.points?.map((p) => p.x);
    expect(xs(handle.onMove.mock.calls[0]![0])).toEqual([100, 108, 112]);
    expect(xs(handle.onEnd.mock.calls[0]![0])).toEqual([100, 108, 112]);
  });

  it('ends the action a release first crossing it started even when its move throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handle, send } = setup(10);
    handle.onMove.mockImplementation(() => { throw new Error('preview failed'); });
    send(at('pointerdown', 100));
    send(at('pointerup', 112));
    expect(handle.onEnd).toHaveBeenCalledOnce();
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
    error.mockRestore();
  });

  it('starts the action once when its start dispatches another move past it', () => {
    const { handle, start, send, dispatcher } = setup(8);
    start.mockImplementationOnce(() => { send(at('pointermove', 130)); return handle; });
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(start).toHaveBeenCalledOnce();
    send(at('pointerup', 130));
    expect(handle.onEnd).toHaveBeenCalledOnce();
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it('ends the drag, as without a threshold, when the started handle throws on subscribe', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handle, send, dispatcher } = setup(8);
    Object.assign(handle, { subscribe: () => { throw new Error('subscribe failed'); } });
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"probe" threw on subscribe'), expect.any(Error));
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(dispatcher.inFlight().size).toBe(0);
    send(at('pointermove', 130));
    expect(handle.onMove).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('feeds no move to a started handle a listener canceled while it subscribed', () => {
    const { handle, send, dispatcher } = setup(8);
    Object.assign(handle, { subscribe: (changed: () => void) => { changed(); return () => {}; } });
    send(at('pointerdown', 100));
    const unsubscribe = dispatcher.subscribe(() => {
      unsubscribe();
      dispatcher.cancelAll('cancel');
    });
    send(at('pointermove', 120));
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(handle.onMove).not.toHaveBeenCalled();
  });
});


describe('a release that first crosses a drag threshold', () => {
  const pair = (first: OngoingHandle) => {
    const startFirst = vi.fn((): OngoingHandle => first);
    const taker = { onMove: vi.fn((_ctx: InvocationCtx) => {}), onEnd: vi.fn((_ctx: InvocationCtx, _reason: string) => {}) };
    const held = ongoingAction('held', { kind: 'drag' }, startFirst);
    (held.invoker as OngoingInvoker).dragThresholdPx = 10;
    const dispatcher = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([held, ongoingAction('taker', { kind: 'drag' }, vi.fn(() => taker))]) });
    return { startFirst, taker, dispatcher, send: (e: InputEvent) => dispatcher.handleInput(e, ctx) };
  };

  it('does not start a deferred drag at the return point of an unseen release', () => {
    const { startFirst, dispatcher, send } = pair({ onEnd: vi.fn() });
    send(at('pointerdown', 100));
    send({ ...at('pointerup', 120), kind: 'pointerup', unseen: true });
    expect(startFirst.mock.calls).toHaveLength(0);
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it.each(['passes the move', 'declines'] as const)('goes to the next candidate, which commits, when the action it starts %s', (how) => {
    const passer = { onMove: vi.fn(() => 'pass' as const), onEnd: vi.fn() };
    const { taker, dispatcher, send } = pair(how === 'declines' ? {} : passer);
    send(at('pointerdown', 100));
    expect(send(at('pointerup', 120))).toBe('handled');
    if (how !== 'declines') {
      expect(passer.onEnd).toHaveBeenCalledOnce();
      expect(passer.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    }
    expect(taker.onMove).toHaveBeenCalledOnce();
    expect(taker.onEnd).toHaveBeenCalledOnce();
    const [ended, reason] = taker.onEnd.mock.calls[0]!;
    expect(reason).toBe('commit');
    expect(ended.drag).toMatchObject({ start: { x: 100 }, current: { x: 120 } });
    expect(ended.drag?.points?.map((p) => p.x)).toEqual([100, 120]);
    expect(dispatcher.inFlight().size).toBe(0);
  });

  it('leaves in flight a drag its move opened on the pointer', () => {
    const replacement = { onMove: vi.fn(), onEnd: vi.fn() };
    const first: OngoingHandle = {
      onMove: () => {
        dispatcher.cancelAll('cancel');
        startFirst.mockReturnValueOnce({ onMove: () => 'pass' });
        send(at('pointerdown', 50));
        send(at('pointermove', 70));
      },
    };
    const { startFirst, taker, dispatcher, send } = pair(first);
    Object.assign(taker, replacement);
    send(at('pointerdown', 100));
    send(at('pointerup', 120));
    expect(replacement.onEnd).not.toHaveBeenCalled();
    expect([...dispatcher.inFlight().values()]).toEqual([taker]);
  });
});

describe('where a drag its threshold held ends', () => {
  it('is where the pointer had got to when the started handle throws on subscribe', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handle, send } = setup(8);
    Object.assign(handle, { subscribe: () => { throw new Error('subscribe failed'); } });
    send(at('pointerdown', 10));
    send({ ...at('pointermove', 30), shiftKey: true });
    const [ctx, reason] = handle.onEnd.mock.calls[0] as unknown as [InvocationCtx, string];
    expect(reason).toBe('cancel');
    expect(ctx).toMatchObject({ world: { x: 30 }, modifiers: { shift: true }, drag: { start: { x: 10 }, delta: { x: 20 } } });
    expect(ctx.drag?.points?.map((p) => p.x)).toEqual([10, 30]);
    error.mockRestore();
  });

  it.each(['commit', 'cancel'] as const)('keeps the %s it was ended with while its start ran', (reason) => {
    const { handle, start, send, dispatcher } = setup(8);
    start.mockImplementationOnce(() => {
      if (reason === 'commit') send(at('pointerup', 125));
      else dispatcher.cancelAll('cancel');
      return handle;
    });
    send(at('pointerdown', 100));
    send(at('pointermove', 120));
    expect(handle.onEnd).toHaveBeenCalledOnce();
    expect(handle.onEnd).toHaveBeenCalledWith(expect.anything(), reason);
    expect(dispatcher.inFlight().size).toBe(0);
  });
});

it('commits a drag that a new press on its pointer replaces where it had got to', () => {
  const { handle, send } = setup(undefined);
  send(at('pointerdown', 10));
  send(at('pointermove', 30));
  send(at('pointerdown', 200));
  const [ctx, reason] = handle.onEnd.mock.calls[0] as unknown as [InvocationCtx, string];
  expect(reason).toBe('commit');
  expect(ctx).toMatchObject({ world: { x: 30 }, drag: { start: { x: 10 }, delta: { x: 20 } } });
});

describe("a release's trail", () => {
  const trailOf = (events: InputEvent[]) => {
    const { handle, send } = setup(undefined);
    events.forEach(send);
    return { xs: (handle.onEnd.mock.calls[0]![0] as InvocationCtx).drag?.points?.map((p) => p.x), moves: handle.onMove.mock.calls.length };
  };

  it('ends where the drag lifted, which is no move of its own', () => {
    expect(trailOf([at('pointerdown', 100), at('pointermove', 110), at('pointerup', 125)])).toEqual({ xs: [100, 110, 125], moves: 1 });
  });

  it('counts the last move once when the drag lifted there', () => {
    expect(trailOf([at('pointerdown', 100), at('pointermove', 110), at('pointerup', 110)])).toEqual({ xs: [100, 110], moves: 1 });
  });
});
