import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubColorScheme } from './stubMatchMedia';

afterEach(() => { vi.unstubAllGlobals(); });

describe('stubMatchMedia', () => {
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
});
