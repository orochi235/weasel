import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import type { InvocationCtx, OngoingHandle } from '../../actions/invoker';
import { createDispatcher } from '../dispatcher';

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

  describe('begun again from inside a begin of the same action', () => {
    /** Each handle started, with its `onEnd`, where `hook` may begin the action once more from one of its callbacks. */
    function scrubbing(hook: (at: 'start' | 'subscribe' | 'unsubscribe' | 'end', nth: number, again: () => void) => void) {
      const ends: Array<ReturnType<typeof vi.fn>> = [];
      const again = (): void => { d.beginUiOngoing('scrub', {}); };
      const action = ongoing('scrub', () => {
        const nth = ends.length;
        const onEnd = vi.fn(() => { hook('end', nth, again); });
        ends.push(onEnd);
        hook('start', nth, again);
        return {
          onEnd,
          subscribe: () => {
            hook('subscribe', nth, again);
            return () => { hook('unsubscribe', nth, again); };
          },
        };
      });
      const d = dispatcherFor(action);
      return { d, ends };
    }

    /** One handle is in flight, a last begin's, and every other ended once. */
    function expectOneLive(d: ReturnType<typeof dispatcherFor>, ends: Array<ReturnType<typeof vi.fn>>): void {
      expect(d.inFlight().size).toBe(1);
      expect(ends.filter((e) => e.mock.calls.length === 0)).toHaveLength(1);
      d.beginUiOngoing('scrub', {})?.end('commit');
      expect(d.inFlight().size).toBe(0);
      for (const e of ends) expect(e).toHaveBeenCalledOnce();
    }

    it('from its start, keeps the later handle and cancels the one start returns', () => {
      const { d, ends } = scrubbing((at, nth, again) => { if (at === 'start' && nth === 0) again(); });
      expect(d.beginUiOngoing('scrub', {})).toBeNull();
      expect(ends[0].mock.calls).toEqual([[expect.anything(), 'cancel']]);
      expectOneLive(d, ends);
    });

    it('from its subscription, keeps the later handle and commits the earlier', () => {
      const { d, ends } = scrubbing((at, nth, again) => { if (at === 'subscribe' && nth === 0) again(); });
      expect(d.beginUiOngoing('scrub', {})).toBeNull();
      expect(ends[0].mock.calls).toEqual([[expect.anything(), 'commit']]);
      expectOneLive(d, ends);
    });

    for (const at of ['unsubscribe', 'end'] as const) {
      it(`from the prior handle's ${at}, keeps the later handle and starts no third`, () => {
        const { d, ends } = scrubbing((now, nth, again) => { if (now === at && nth === 0) again(); });
        d.beginUiOngoing('scrub', {});
        expect(d.beginUiOngoing('scrub', {})).toBeNull();
        expect(ends).toHaveLength(2);
        expectOneLive(d, ends);
      });
    }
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
