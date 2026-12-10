import { describe, expect, it, vi } from 'vitest';
import { isChunkLoadError, RELOAD_WINDOW_MS, reloadOnce, reloadOnStaleChunks, type ReloadStore } from '@shared/chunkReload';

const memory = (): ReloadStore => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe('isChunkLoadError', () => {
  it("recognizes each engine's wording for a chunk that failed to load", () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://michaelbaker.tech/weasel/assets/AnnotationCaptureDemo-Bhhd94Cd.js',
      'error loading dynamically imported module: https://example.com/weasel/assets/a.js',
      'Importing a module script failed.',
      'Unable to preload CSS for /weasel/assets/a.css',
    ]) {
      expect(isChunkLoadError(new TypeError(message)), message).toBe(true);
    }
  });

  it('leaves every other error alone', () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});

describe('reloadOnce', () => {
  it('allows one reload, then refuses until the window has passed', () => {
    const store = memory();
    expect(reloadOnce(store, 1_000)).toBe(true);
    expect(reloadOnce(store, 1_000 + RELOAD_WINDOW_MS - 1)).toBe(false);
    expect(reloadOnce(store, 1_000 + RELOAD_WINDOW_MS)).toBe(true);
  });

  it("keeps each app's last reload apart, so one app's reload refuses none in another", () => {
    const store = memory();
    expect(reloadOnce(store, 1_000, '/weasel/draw/')).toBe(true);
    expect(reloadOnce(store, 1_001, '/weasel/ui-lab/')).toBe(true);
    expect(reloadOnce(store, 1_002, '/weasel/draw/')).toBe(false);
  });

  it('reloads again once the clock has been set back past the last reload', () => {
    const store = memory();
    expect(reloadOnce(store, 10 * RELOAD_WINDOW_MS)).toBe(true);
    expect(reloadOnce(store, 1_000)).toBe(true);
    expect(reloadOnce(store, 1_001)).toBe(false);
  });

  it('refuses when nothing can remember the last reload', () => {
    expect(reloadOnce(undefined, 1_000)).toBe(false);
    const denied: ReloadStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {},
    };
    expect(reloadOnce(denied, 1_000)).toBe(false);
  });
});

describe('reloadOnStaleChunks', () => {
  it('listens once per window however often the entry module re-runs', () => {
    const add = vi.spyOn(window, 'addEventListener');
    try {
      reloadOnStaleChunks();
      reloadOnStaleChunks();
      expect(add.mock.calls.filter(([type]) => type === 'vite:preloadError').length).toBeLessThanOrEqual(1);
    } finally {
      add.mockRestore();
    }
  });

  it('leaves a lazy module that loaded and threw to its error, without reloading', () => {
    reloadOnStaleChunks();
    const event = Object.assign(new Event('vite:preloadError', { cancelable: true }), { payload: new Error('boom') });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
