import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../actions/action';
import type { InvocationCtx, OngoingHandle } from '../actions/invoker';
import { createDispatcher } from './dispatcher';

function ongoing(id: string, start: (ctx: InvocationCtx) => OngoingHandle): Action {
  return { id, label: id, invoker: { timing: 'ongoing', start } };
}

function dispatcherFor(action: Action) {
  return createDispatcher({ getAction: (id) => (id === action.id ? action : undefined) });
}

describe('a UI-driven handle', () => {
  it('commits a prior handle of its action with the deps that handle began with', () => {
    const ended: unknown[] = [];
    const action = ongoing('scrub', () => ({ onEnd: (ctx) => { ended.push(ctx.deps); } }));
    const d = dispatcherFor(action);
    d.beginUiOngoing('scrub', { scope: 'first' });
    d.beginUiOngoing('scrub', { scope: 'second' });
    expect(ended).toEqual([{ scope: 'first' }]);
  });

  it('does not start when the prior handle\'s commit cancels every gesture', () => {
    const start = vi.fn((): OngoingHandle => ({ onEnd: () => { d.cancelAll('cancel'); } }));
    const action = ongoing('scrub', start);
    const d = dispatcherFor(action);
    d.beginUiOngoing('scrub', {});
    expect(d.beginUiOngoing('scrub', {})).toBeNull();
    expect(start).toHaveBeenCalledOnce();
    expect(d.inFlight().size).toBe(0);
  });

  it('commits a handle a reentrant start of the same action opened, leaving one in flight', () => {
    let nested = true;
    const onEnd = vi.fn();
    const action = ongoing('scrub', () => {
      if (nested) {
        nested = false;
        d.beginUiOngoing('scrub', {});
      }
      return { onEnd };
    });
    const d = dispatcherFor(action);
    const outer = d.beginUiOngoing('scrub', {});
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0][1]).toBe('commit');
    expect([...d.inFlight().keys()]).toEqual([outer?.gestureId]);
    d.beginUiOngoing('scrub', {});
    expect(d.inFlight().size).toBe(1);
  });

  it("shows its action's active cursor", () => {
    const action = ongoing('scrub', () => ({ onMove: () => {} }));
    action.activeCursor = 'ew-resize';
    const d = dispatcherFor(action);
    d.beginUiOngoing('scrub', {});
    expect(d.inFlightCursor()).toBe('ew-resize');
  });

  it("falls back to its action's cursor, resolved with the params it began with", () => {
    const action = ongoing('scrub', () => ({ onMove: () => {} }));
    action.cursor = (p) => (p?.axis === 'x' ? 'ew-resize' : 'ns-resize');
    const d = dispatcherFor(action);
    d.beginUiOngoing('scrub', {}, { axis: 'x' });
    expect(d.inFlightCursor()).toBe('ew-resize');
  });
});
