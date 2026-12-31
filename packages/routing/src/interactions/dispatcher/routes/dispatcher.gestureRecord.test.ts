/** A gesture's origin, trail and hand-off state belong to it, not to its slot, whatever a callback opens there. */
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '../../actions/invoker';
import { createDispatcher, createDispatchTrace } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const at = (kind: 'pointerdown' | 'pointermove' | 'pointerup', x: number): InputEvent =>
  ({ kind, x, y: 0, clientX: x, clientY: 0, ...MODS });
const down = (x: number): InputEvent => at('pointerdown', x);
const move = (x: number): InputEvent => at('pointermove', x);
const up = (x: number): InputEvent => at('pointerup', x);

const plain = () => ({ onMove: vi.fn(), onEnd: vi.fn() }) satisfies OngoingHandle;
const dragOf = (fn: ReturnType<typeof plain>['onMove']) => (fn.mock.calls.at(-1)![0] as InvocationCtx).drag!;
const xs = (fn: ReturnType<typeof plain>['onMove']) => dragOf(fn).points?.map((p) => p.x);

/** A dispatcher over one drag action per entry of `starts`, ranked in order. */
function setup(...starts: Mock[]) {
  const dispatcher = createDispatcher();
  const ctx = makeCtx({ actions: makeRegistry(starts.map((s, i) => ongoingAction(`drag${i}`, { kind: 'drag' }, s))) });
  return { dispatcher, ctx, send: (e: InputEvent) => dispatcher.handleInput(e, ctx) };
}

afterEach(() => { vi.restoreAllMocks(); });

describe("a drag opened in another's slot", () => {
  it.each(['onEnd', 'unsubscribe'] as const)("keeps its own origin and trail when the drag a press replaces opened it from its %s", (from) => {
    const replacement = plain();
    const start = vi.fn();
    const { dispatcher, send } = setup(start);
    const reopen = () => { send(down(50)); };
    const old: OngoingHandle = from === 'onEnd' ? { onEnd: reopen } : { onEnd: vi.fn(), subscribe: () => reopen };
    start.mockReturnValueOnce(old).mockReturnValueOnce(replacement);
    send(down(0));
    expect(send(down(100))).toBe('handled');
    expect(start).toHaveBeenCalledTimes(2);
    expect([...dispatcher.inFlight().values()]).toEqual([replacement]);
    send(move(70));
    expect(dragOf(replacement.onMove)).toMatchObject({ start: { x: 50 }, delta: { x: 20 } });
    expect(xs(replacement.onMove)).toEqual([50, 70]);
  });

  it('keeps its own origin and trail when the start that opened it throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const replacement = plain();
    const start = vi.fn();
    const { send } = setup(start);
    start.mockImplementationOnce(() => {
      send(down(50));
      throw new Error('start failed');
    }).mockReturnValueOnce(replacement);
    send(down(0));
    send(move(70));
    expect(dragOf(replacement.onMove)).toMatchObject({ start: { x: 50 }, delta: { x: 20 } });
    expect(xs(replacement.onMove)).toEqual([50, 70]);
  });

  it('is handed neither the move nor the trail of a drag whose taker a trace listener replaced with it', () => {
    const passes: OngoingHandle = { onMove: () => 'pass' };
    const taker = plain();
    const replacement = plain();
    const second = vi.fn().mockReturnValueOnce(taker);
    const { dispatcher, ctx } = setup(vi.fn().mockReturnValueOnce(passes).mockReturnValueOnce(replacement), second);
    const trace = createDispatchTrace(50, true);
    const traced = { ...ctx, trace };
    dispatcher.handleInput(down(0), traced);
    const off = trace.subscribe(() => {
      off();
      dispatcher.cancelAll('cancel');
      dispatcher.handleInput(down(50), ctx);
    });
    dispatcher.handleInput(move(20), traced);
    expect(second).toHaveBeenCalledOnce();
    expect(taker.onMove).not.toHaveBeenCalled();
    expect(replacement.onMove).not.toHaveBeenCalled();
    dispatcher.handleInput(move(70), ctx);
    expect(xs(replacement.onMove)).toEqual([50, 70]);
  });
});

it('hands a drag on when its handle passes a move sent while it subscribes', () => {
  const taker = plain();
  let told = false;
  const passes: OngoingHandle = {
    onMove: () => 'pass',
    onEnd: vi.fn(),
    subscribe: (changed) => { changed(); return () => {}; },
  };
  const { dispatcher, send } = setup(vi.fn().mockReturnValue(passes), vi.fn().mockReturnValue(taker));
  dispatcher.subscribe(() => {
    if (told) return;
    told = true;
    send(move(20));
  });
  send(down(0));
  expect(passes.onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
  expect([...dispatcher.inFlight().values()]).toEqual([taker]);
  expect(xs(taker.onMove)).toEqual([0, 20]);
  send(up(20));
  expect(taker.onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
});

it("leaves the next drag on the pointer no modifier roles of one whose start canceled it", () => {
  const next = plain();
  const { dispatcher, send } = setup(vi.fn().mockReturnValue(next));
  const canceled = { ...ongoingAction('canceled', { kind: 'drag' }, vi.fn(() => { dispatcher.cancelAll('cancel'); return {}; })), modifierRoles: { snap: { keys: ['shift'] as const, label: 'Snap' } } };
  dispatcher.handleInput(down(0), makeCtx({ actions: makeRegistry([canceled]) }));
  send(down(0));
  send(move(20));
  expect((next.onMove.mock.calls[0]![0] as InvocationCtx).roles).toBeUndefined();
});
