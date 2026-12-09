import { describe, expect, it, vi } from 'vitest';
import type { Dispatcher } from './dispatcherApi';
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
  } as unknown as Dispatcher;
  return {
    dispatcher,
    hold: (n: number) => { held = n; },
    notify: () => { for (const fn of [...listeners]) fn(); },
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
    a.hold(0);
    a.notify();
    expect(requestRedraw).toHaveBeenCalledOnce();
  });
});
