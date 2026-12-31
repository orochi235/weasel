/** An ongoing handle in flight always has something that ends it. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import type { InvocationCtx } from '../../actions/invoker';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const keyX: InputEvent = { kind: 'key', key: 'x', ...MODS } as InputEvent;
const press: InputEvent = { kind: 'pointerdown', x: 0, y: 0, clientX: 0, clientY: 0, ...MODS } as InputEvent;

describe('an ongoing action started by a one-shot input, which no later input continues', () => {
  const oneShots: Array<[string, InputEvent, Action['defaultBinding']]> = [
    ['key', keyX, { kind: 'key', key: 'x' }],
    ['click', { kind: 'click', x: 0, y: 0, clientX: 0, clientY: 0, ...MODS } as InputEvent, { kind: 'click' }],
    ['wheel', { kind: 'wheel', deltaX: 0, deltaY: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...MODS } as InputEvent, { kind: 'wheel' }],
  ];
  it.each(oneShots)('starts and commits at once on a %s, leaving nothing in flight', (_name, event, spec) => {
    const log: string[] = [];
    let n = 0;
    const start = vi.fn((_ctx: InvocationCtx) => {
      const id = ++n;
      log.push(`start:${id}`);
      return { onMove: () => {}, onEnd: (_c: InvocationCtx, reason: string) => { log.push(`end:${id}:${reason}`); } };
    });
    const action = ongoingAction('x', spec, start);
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    expect(d.handleInput(event, ctx)).toBe('handled');
    expect(log).toEqual(['start:1', 'end:1:commit']);
    expect(d.inFlight().size).toBe(0);
    d.handleInput(event, ctx);
    expect(log).toEqual(['start:1', 'end:1:commit', 'start:2', 'end:2:commit']);
    expect(d.inFlight().size).toBe(0);
  });

  it('stays in flight from a held key until its keyup', () => {
    const onEnd = vi.fn();
    const action = ongoingAction('x', { kind: 'keyHeld', key: 'x' }, vi.fn(() => ({ onEnd })));
    const d = createDispatcher();
    const ctx = makeCtx({ actions: makeRegistry([action]) });
    d.handleInput({ kind: 'keyHeld', key: 'x', phase: 'down', ...MODS } as InputEvent, ctx);
    expect(d.inFlight().size).toBe(1);
    expect(onEnd).not.toHaveBeenCalled();
    d.handleInput({ kind: 'keyHeld', key: 'x', phase: 'up', ...MODS } as InputEvent, ctx);
    expect(d.inFlight().size).toBe(0);
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'commit');
  });
});

describe('an ongoing action whose start tears the dispatcher down', () => {
  it('ends the handle it returned rather than leaving it in flight', () => {
    const onEnd = vi.fn();
    let d!: ReturnType<typeof createDispatcher>;
    const start = vi.fn(() => {
      d.cancelAll('cancel');
      return { onMove: () => {}, onEnd };
    });
    const action = ongoingAction('drag', { kind: 'drag' }, start);
    d = createDispatcher();
    expect(d.handleInput(press, makeCtx({ actions: makeRegistry([action]) }))).toBe('handled');
    expect(d.inFlight().size).toBe(0);
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
  });
});
