/** An ongoing handle whose `subscribe` throws is ended, as one whose action's `start` throws is never begun. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDispatcher } from '../dispatcher';
import type { DispatcherContext } from '../dispatcher';
import type { ActionsRegistry } from '../../actions/registry';
import type { Action } from '../../actions/action';
import type { DepRegistry } from '../../actions/depRegistry';
import type { InputEvent } from './matcher';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

function setup(subscribe: (changed: () => void) => () => void) {
  const onEnd = vi.fn();
  const drag: Action = {
    id: 'drag', label: 'drag',
    defaultBinding: { kind: 'drag' },
    invoker: { timing: 'ongoing', start: () => ({ onMove: () => {}, onEnd, subscribe }) },
  };
  const actions = { list: () => [drag] } as unknown as ActionsRegistry;
  const depRegistry: DepRegistry = { register: vi.fn().mockReturnValue(() => {}), get: vi.fn() as DepRegistry['get'] };
  const ctx: DispatcherContext = {
    depRegistry, actions, activeToolId: null, hotkeyStack: [], entriesById: new Map(), apple: false,
  };
  const d = createDispatcher({ getAction: (id) => (id === 'drag' ? drag : undefined) });
  const down = { kind: 'pointerdown', x: 0, y: 0, clientX: 0, clientY: 0, pointerId: 1, ...MODS } as unknown as InputEvent;
  return { d, ctx, down, onEnd };
}

const throwing = (): (() => void) => { throw new Error('subscribe failed'); };

afterEach(() => { vi.restoreAllMocks(); });

describe('an ongoing handle whose subscribe throws', () => {
  it('is canceled at a gesture, which consumes the press and leaves nothing in flight', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { d, ctx, down, onEnd } = setup(throwing);
    expect(d.handleInput(down, ctx)).toBe('handled');
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"drag" threw on subscribe'), expect.any(Error));
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(d.inFlight().size).toBe(0);
  });

  it('is canceled when a UI control begins it, which gets no control', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { d, onEnd } = setup(throwing);
    expect(d.beginUiOngoing('drag', {})).toBeNull();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"drag" threw on subscribe'), expect.any(Error));
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(d.inFlight().size).toBe(0);
  });
});

describe('an ongoing handle whose subscription is told at once, and a listener cancels everything', () => {
  it('is ended once and leaves no listener or engaged owner behind', () => {
    const off = vi.fn();
    const { d, ctx, down, onEnd } = setup((changed) => { changed(); return off; });
    const stop = d.subscribe(() => { d.cancelAll('cancel'); });
    d.handleInput(down, ctx);
    stop();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(off).toHaveBeenCalledOnce();
    expect(d.inFlight().size).toBe(0);
    expect(d.getActiveAction()).toEqual({ kind: null, id: null });
  });

  it('gives a UI control nothing to drive', () => {
    const off = vi.fn();
    const { d, onEnd } = setup((changed) => { changed(); return off; });
    const stop = d.subscribe(() => { d.cancelAll('cancel'); });
    expect(d.beginUiOngoing('drag', {})).toBeNull();
    stop();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(off).toHaveBeenCalledOnce();
  });

  it('is ended once when its subscribe throws after that', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const throwsAfter = (changed: () => void): (() => void) => { changed(); throw new Error('subscribe failed'); };
    for (const begin of ['gesture', 'ui'] as const) {
      const { d, ctx, down, onEnd } = setup(throwsAfter);
      const stop = d.subscribe(() => { d.cancelAll('cancel'); });
      if (begin === 'gesture') expect(d.handleInput(down, ctx)).toBe('handled');
      else expect(d.beginUiOngoing('drag', {})).toBeNull();
      stop();
      expect(onEnd).toHaveBeenCalledOnce();
      expect(d.inFlight().size).toBe(0);
    }
    expect(error).toHaveBeenCalledWith(expect.stringContaining('threw on subscribe'), expect.any(Error));
  });
});
