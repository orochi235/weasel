import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubColorScheme } from './stubMatchMedia';

afterEach(() => { vi.unstubAllGlobals(); });

describe('stubMatchMedia', () => {
  it('only delivers changes and removes a one-shot subscription after delivery', () => {
    const set = stubColorScheme('light');
    const list = matchMedia('(prefers-color-scheme: dark)');
    const once = vi.fn();
    const always = vi.fn();
    list.addEventListener('change', once, { once: true });
    list.addEventListener('change', always);
    set('light');
    expect(always).not.toHaveBeenCalled();
    set('dark');
    expect(set.listeners.size).toBe(1);
    set('light');
    expect(once).toHaveBeenCalledOnce();
    expect(always).toHaveBeenCalledTimes(2);
  });

  it('keeps one callback subscribed to two lists apart', () => {
    const set = stubColorScheme('light');
    const seen = vi.fn();
    const light = matchMedia('(prefers-color-scheme: light)');
    const dark = matchMedia('(prefers-color-scheme: dark)');
    light.addEventListener('change', seen);
    dark.addEventListener('change', seen);
    light.removeEventListener('change', seen);
    expect(set.listeners.size).toBe(1);
    set('dark');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('hands each listener an event carrying the answer of its own list', () => {
    const set = stubColorScheme('light');
    const seen: { matches: boolean; media: string }[] = [];
    const listener = (event: MediaQueryListEvent) => seen.push({ matches: event.matches, media: event.media });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', listener);
    set('dark');
    expect(seen).toEqual([{ matches: true, media: '(prefers-color-scheme: dark)' }]);
  });
});
