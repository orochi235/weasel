import { describe, expect, it, vi } from 'vitest';
import type { Dispatcher } from '../contract/dispatcherApi';
import { trackDispatchers } from './trackDispatchers';

function fakeDispatcher() {
  const listeners = new Set<() => void>();
  let held = 0;
  const dispatcher = {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    inFlight: () => ({ size: held }),
    cancelAll: vi.fn(() => {
      held = 0;
      for (const fn of [...listeners]) fn();
    }),
  } as unknown as Dispatcher;
  return {
    dispatcher,
    hold: (n: number) => { held = n; },
  };
}

describe('a dispatcher that leaves the live list with a gesture held', () => {
  it('still asks for a redraw when that gesture ends', () => {
    const a = fakeDispatcher();
    let live = [a.dispatcher];
    let changed = (): void => {};
    const requestRedraw = vi.fn();
    const tracked = trackDispatchers({
      dispatchers: () => live,
      dispatchersChanged: (fn) => { changed = fn; return () => {}; },
      requestRedraw,
    }, () => {}, () => false);
    tracked.uses(a.dispatcher);
    a.hold(1);
    live = [];
    changed();
    expect(a.dispatcher.cancelAll).not.toHaveBeenCalled();
    expect(tracked.uses(a.dispatcher)).toBe(false);
    expect(a.dispatcher.cancelAll).toHaveBeenCalledWith('cancel', { keepUi: true });
    expect(requestRedraw).toHaveBeenCalledOnce();
  });
});
