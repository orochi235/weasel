import { describe, expect, it, vi } from 'vitest';
import { isChunkLoadError, reloadOnce, reloadOnStaleChunks, type ReloadStore } from '@shared/chunkReload';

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
  it('refuses a retry even when startup took longer than 30 seconds', () => {
    const store = memory();
    expect(reloadOnce(store, 1_000, 900)).toBe(true);
    expect(reloadOnce(store, 50_000, 1_001)).toBe(false);
  });

  it('lets each stale sibling recover without resetting the first retry time', () => {
    const store = memory();
    expect(reloadOnce(store, 1_000, 900)).toBe(true);
    expect(reloadOnce(store, 1_500, 950)).toBe(true);
    expect(reloadOnce(store, 2_000, 1_001)).toBe(false);
    expect(reloadOnce(store, 2_000, 1_501)).toBe(false);
  });

  it('keeps each app’s reload record separate', () => {
    const store = memory();
    expect(reloadOnce(store, 1_000, 900, '/weasel/draw/')).toBe(true);
    expect(reloadOnce(store, 1_001, 900, '/weasel/ui-lab/')).toBe(true);
    expect(reloadOnce(store, 1_002, 1_001, '/weasel/draw/')).toBe(false);
  });

  it('allows a different build to recover once', () => {
    const store = memory();
    expect(reloadOnce(store, 1_000, 900, '/', 'old')).toBe(true);
    expect(reloadOnce(store, 2_000, 1_001, '/', 'new')).toBe(true);
    expect(reloadOnce(store, 3_000, 2_001, '/', 'new')).toBe(false);
  });

  it('establishes a new retry time after the clock is set back', () => {
    const store = memory();
    expect(reloadOnce(store, 50_000, 900)).toBe(true);
    expect(reloadOnce(store, 1_000, 900)).toBe(true);
    expect(reloadOnce(store, 1_002, 1_001)).toBe(false);
  });

  it('ignores a timestamp stored by the previous guard', () => {
    const store = memory();
    store.setItem('weasel-demos:chunk-reload:/', '999');
    expect(reloadOnce(store, 1_000, 999, '/')).toBe(true);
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
