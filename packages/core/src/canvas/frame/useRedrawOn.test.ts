import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { RenderLayer } from 'core/layers/render';
import { useRedrawOn } from './useRedrawOn';
import { useComposedLayers } from '../layers/useLayerStack';

/** A source counting its live listeners, its subscribe or unsubscribe throwing when told to. */
function source(fail?: 'subscribe' | 'unsubscribe') {
  const live = new Set<() => void>();
  return {
    live,
    subscribe: (fn: () => void) => {
      if (fail === 'subscribe') throw new Error('subscribe');
      live.add(fn);
      return () => {
        live.delete(fn);
        if (fail === 'unsubscribe') throw new Error('unsubscribe');
      };
    },
  };
}

const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

/** Each hook's subscription over `sources`. */
const hooks: [string, (sources: ReturnType<typeof source>[]) => () => void][] = [
  ['useRedrawOn', (sources) => { useRedrawOn(sources, noop); return noop; }],
  ['useComposedLayers', (sources) => {
    useComposedLayers(sources as unknown as RenderLayer<unknown>[], {
      viewRegistry: null, debugOverlay: null, extrasRef: EXTRAS, extrasVersion: 0, cursorLayer: CURSOR,
    }, noop);
    return noop;
  }],
];
const noop = (): void => {};
const EXTRAS = { current: new Set<RenderLayer<unknown>>() };
const CURSOR = { id: 'cursor', draw: () => [] } as unknown as RenderLayer<unknown>;

describe.each(hooks)('%s', (_name, hook) => {
  it('releases the subscriptions made before one that throws', () => {
    const spy = quiet();
    const first = source();
    try {
      expect(() => renderHook(() => hook([first, source('subscribe')]))).toThrow('subscribe');
    } finally {
      spy.mockRestore();
    }
    expect(first.live.size).toBe(0);
  });

  it('releases every subscription though one unsubscribe throws', () => {
    const spy = quiet();
    const first = source('unsubscribe');
    const second = source();
    const { unmount } = renderHook(() => hook([first, second]));
    expect(first.live.size + second.live.size).toBe(2);
    try {
      unmount();
    } catch {
      // The failing unsubscribe is reported; what matters is that the rest were still released.
    } finally {
      spy.mockRestore();
    }
    expect(second.live.size).toBe(0);
  });
});
