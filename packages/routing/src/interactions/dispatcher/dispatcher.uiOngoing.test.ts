import { describe, it, expect, vi } from 'vitest';
import { createDispatcher } from './dispatcher';
import type { Action } from '../actions/action';
import type { OngoingHandle, InvocationCtx } from '../actions/invoker';

function makeOngoingAction(id: string, hooks: Partial<OngoingHandle> & {
  onStart?: (ctx: InvocationCtx) => void;
}): Action {
  return {
    id,
    label: id,
    invoker: {
      timing: 'ongoing',
      start(ctx) {
        hooks.onStart?.(ctx);
        return {
          onMove: hooks.onMove,
          onEnd: hooks.onEnd,
          previewIds: hooks.previewIds,
          previewData: hooks.previewData,
          previewPose: hooks.previewPose,
        };
      },
    },
  };
}

describe('Dispatcher.beginUiOngoing', () => {
  it('returns null when a subscriber supersedes a begin', () => {
    const action = makeOngoingAction('scrub', { onEnd: vi.fn() });
    const d = createDispatcher({ getAction: () => action });
    const off = d.subscribe(() => {
      off();
      expect(d.beginUiOngoing('scrub', {})?.active).toBe(true);
    });
    expect(d.beginUiOngoing('scrub', {})).toBeNull();
  });

  it('returns null when the action is unknown', () => {
    const d = createDispatcher({ getAction: () => undefined });
    expect(d.beginUiOngoing('missing', {})).toBeNull();
  });

  it('returns null when the invoker is not ongoing', () => {
    const action: Action = {
      id: 'immediate',
      label: 'immediate',
      invoker: { timing: 'immediate', run: () => {} },
    };
    const d = createDispatcher({ getAction: (id) => id === action.id ? action : undefined });
    expect(d.beginUiOngoing('immediate', {})).toBeNull();
  });

  it('calls start with the given params, then onMove on update, then onEnd on end', () => {
    const onStart = vi.fn();
    const onMove = vi.fn();
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onStart, onMove, onEnd });
    const d = createDispatcher({ getAction: (id) => id === 'test' ? action : undefined });

    const ctrl = d.beginUiOngoing('test', { stub: 'sel-stub' }, { color: '#ff0000' });
    expect(ctrl).not.toBeNull();
    expect(onStart).toHaveBeenCalledOnce();
    expect(onStart.mock.calls[0][0].params).toEqual({ color: '#ff0000' });
    expect(onStart.mock.calls[0][0].deps).toEqual({ stub: 'sel-stub' });

    ctrl!.update({ color: '#00ff00' });
    expect(onMove).toHaveBeenCalledOnce();
    expect(onMove.mock.calls[0][0].params).toEqual({ color: '#00ff00' });

    ctrl!.end('commit');
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('commit');
  });

  it('registers the handle in inFlight so inFlight reports it', () => {
    const action = makeOngoingAction('test', {
      onMove: vi.fn(),
      onEnd: vi.fn(),
      previewIds: () => ['a'],
    });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, {});
    expect(ctrl).not.toBeNull();
    expect([...d.inFlight().values()].length).toBe(1);
    ctrl!.end('commit');
    expect([...d.inFlight().values()].length).toBe(0);
  });

  it('end is idempotent', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, {})!;
    ctrl.end('commit');
    ctrl.end('cancel');
    ctrl.end('commit');
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('update is a no-op after end', () => {
    const onMove = vi.fn();
    const action = makeOngoingAction('test', { onMove, onEnd: vi.fn() });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, {})!;
    ctrl.end('commit');
    ctrl.update({ color: '#abcdef' });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('auto-commits a prior UI handle for the same actionId before starting a new one', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    const a = d.beginUiOngoing('test', {}, { v: 1 })!;
    const b = d.beginUiOngoing('test', {}, { v: 2 })!;
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('commit');
    expect(a.gestureId).not.toBe(b.gestureId);
    b.end('commit');
  });

  it('returns null when start returns an empty handle', () => {
    const action = makeOngoingAction('test', {});
    const d = createDispatcher({ getAction: () => action });
    expect(d.beginUiOngoing('test', {}, {})).toBeNull();
  });

  it('cancelAll fires onEnd with cancel reason and clears uiOngoingByAction so the same actionId can be started fresh', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    // Start a UI-driven handle.
    d.beginUiOngoing('test', {}, { v: 1 });
    expect([...d.inFlight().values()].length).toBe(1);

    // cancelAll should fire onEnd with 'cancel' and clear internal state.
    d.cancelAll('cancel');
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('cancel');
    expect([...d.inFlight().values()].length).toBe(0);

    // Starting the same actionId again must NOT double-fire onEnd (no stale
    // uiOngoingByAction entry) and must succeed cleanly.
    const ctrl2 = d.beginUiOngoing('test', {}, { v: 2 });
    expect(ctrl2).not.toBeNull();
    expect(onEnd).toHaveBeenCalledOnce(); // still only once
    ctrl2!.end('commit');
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it('a control whose handle cancelAll already ended does not fire onEnd again', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, { v: 1 })!;
    d.cancelAll('cancel');
    ctrl.end('commit');

    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('cancel');
  });

  it('cancelAll with keepUi leaves a UI control\'s handle in flight', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, { v: 1 })!;
    d.cancelAll('cancel', { keepUi: true });
    expect(onEnd).not.toHaveBeenCalled();
    expect(ctrl.active).toBe(true);
    ctrl.end('commit');
    expect(onEnd.mock.calls[0][1]).toBe('commit');
  });

  it('update is a no-op after cancelAll ended the handle', () => {
    const onMove = vi.fn();
    const action = makeOngoingAction('test', { onMove, onEnd: vi.fn() });
    const d = createDispatcher({ getAction: () => action });

    const ctrl = d.beginUiOngoing('test', {}, { v: 1 })!;
    d.cancelAll('cancel');
    ctrl.update({ v: 2 });

    expect(onMove).not.toHaveBeenCalled();
    expect([...d.inFlight().values()].length).toBe(0);
  });

  it('a control auto-committed by a later begin does not fire onEnd again', () => {
    const onEnd = vi.fn();
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd });
    const d = createDispatcher({ getAction: () => action });

    const a = d.beginUiOngoing('test', {}, { v: 1 })!;
    const b = d.beginUiOngoing('test', {}, { v: 2 })!;
    a.end('cancel');

    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('commit');
    b.end('commit');
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it('subscribers are notified on begin / update / end', () => {
    const action = makeOngoingAction('test', { onMove: vi.fn(), onEnd: vi.fn() });
    const d = createDispatcher({ getAction: () => action });
    const sub = vi.fn();
    d.subscribe(sub);

    const ctrl = d.beginUiOngoing('test', {}, {})!;
    expect(sub).toHaveBeenCalledTimes(1);
    ctrl.update({ x: 1 });
    expect(sub).toHaveBeenCalledTimes(2);
    ctrl.end('commit');
    expect(sub).toHaveBeenCalledTimes(3);
  });
});

describe('a begin that commits the prior handle and starts nothing', () => {
  it('still tells subscribers the prior one ended', () => {
    let second = false;
    const action: Action = {
      id: 'test', label: 'test',
      invoker: { timing: 'ongoing', start: () => (second ? {} : { onEnd: vi.fn() }) },
    };
    const d = createDispatcher({ getAction: () => action });
    d.beginUiOngoing('test', {}, {});
    const sub = vi.fn();
    d.subscribe(sub);
    const before = d.getVersion();
    second = true;
    expect(d.beginUiOngoing('test', {}, {})).toBeNull();
    expect(sub).toHaveBeenCalled();
    expect(d.getVersion()).toBeGreaterThan(before);
  });
});

describe('a UI handle ending', () => {
  it('is out of flight before its onEnd runs, as a gesture is', () => {
    let seen: number | null = null;
    let d!: ReturnType<typeof createDispatcher>;
    const action = makeOngoingAction('slide', { onEnd: () => { seen = d.inFlight().size; } });
    d = createDispatcher({ getAction: (id) => (id === 'slide' ? action : undefined) });
    d.beginUiOngoing('slide', {})!.end('commit');
    expect(seen).toBe(0);
    seen = null;
    d.beginUiOngoing('slide', {});
    d.beginUiOngoing('slide', {});
    expect(seen).toBe(0);
  });

  it('runs onEnd once when its onEnd begins the same action again', () => {
    const onEnd = vi.fn();
    let d!: ReturnType<typeof createDispatcher>;
    const action = makeOngoingAction('slide', {
      onEnd: () => { onEnd(); if (onEnd.mock.calls.length === 1) d.beginUiOngoing('slide', {}); },
    });
    d = createDispatcher({ getAction: (id) => (id === 'slide' ? action : undefined) });
    d.beginUiOngoing('slide', {})!.end('commit');
    expect(onEnd).toHaveBeenCalledOnce();
    expect(d.inFlight().size).toBe(1);
  });
});

describe('a handle that says what it shows changed', () => {
  it('is heard while in flight, and not once it ends', () => {
    let changed: (() => void) | null = null;
    const unsubscribe = vi.fn();
    const action: Action = {
      id: 'test', label: 'test',
      invoker: {
        timing: 'ongoing',
        start: () => ({ onEnd: vi.fn(), subscribe: (fn: () => void) => { changed = fn; return unsubscribe; } }),
      },
    };
    const d = createDispatcher({ getAction: () => action });
    const ctrl = d.beginUiOngoing('test', {}, {})!;
    const sub = vi.fn();
    d.subscribe(sub);
    changed!();
    expect(sub).toHaveBeenCalledTimes(1);
    ctrl.end('commit');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('cancels and returns no control for a start that ends every gesture itself', () => {
    const onEnd = vi.fn();
    let d: ReturnType<typeof createDispatcher> | null = null;
    const action = makeOngoingAction('scrub', { onStart: () => d!.cancelAll('cancel'), onEnd, onMove: vi.fn() });
    d = createDispatcher({ getAction: (id) => id === action.id ? action : undefined });
    expect(d.beginUiOngoing('scrub', {})).toBeNull();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
    expect(d.inFlight().size).toBe(0);
  });

  it('keeps the control a start that tears down only input returns', () => {
    const onEnd = vi.fn();
    let d: ReturnType<typeof createDispatcher> | null = null;
    const onStart = () => d!.cancelAll('cancel', { keepUi: true });
    const action = makeOngoingAction('scrub', { onStart, onEnd, onMove: vi.fn() });
    d = createDispatcher({ getAction: (id) => id === action.id ? action : undefined });
    const control = d.beginUiOngoing('scrub', {});
    expect(control).not.toBeNull();
    expect(control!.active).toBe(true);
    expect(onEnd).not.toHaveBeenCalled();
  });
});
