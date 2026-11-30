import { describe, expect, it, vi } from 'vitest';
import { watchDevicePixelRatio } from './watchDevicePixelRatio';

/** A window whose density the test sets, with `(resolution: Ndppx)` queries that fire when it moves off N. */
function fakeWindow(dpr: number) {
  const queries = new Map<string, Set<() => void>>();
  const win = {
    devicePixelRatio: dpr,
    matchMedia: (query: string) => {
      const listeners = queries.get(query) ?? new Set<() => void>();
      queries.set(query, listeners);
      return {
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      };
    },
  };
  const setDensity = (next: number) => {
    const was = `(resolution: ${win.devicePixelRatio}dppx)`;
    win.devicePixelRatio = next;
    for (const fn of [...(queries.get(was) ?? [])]) fn();
  };
  const listening = () => [...queries].filter(([, l]) => l.size > 0).map(([q]) => q);
  return { win: win as unknown as Window, setDensity, listening };
}

describe('watchDevicePixelRatio', () => {
  it('reports every change of density, re-arming at the new one, until stopped', () => {
    const { win, setDensity, listening } = fakeWindow(1);
    const seen = vi.fn();
    const stop = watchDevicePixelRatio(seen, win);
    setDensity(2);
    setDensity(1.5);
    expect(seen.mock.calls).toEqual([[2], [1.5]]);
    expect(listening()).toEqual(['(resolution: 1.5dppx)']);
    stop();
    expect(listening()).toEqual([]);
  });

  it('is a no-op where there is no matchMedia', () => {
    const stop = watchDevicePixelRatio(() => {}, { devicePixelRatio: 2 } as unknown as Window);
    expect(stop).toBeTypeOf('function');
    stop();
  });
});
