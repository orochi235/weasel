import { act, renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';

import { afterEach, describe, expect, it } from 'vitest';
import { hashRoute, useCanonicalHashRoute, useHashRoute } from './hashRoute';

const ROUTES = ['palette', 'theme'] as const;

describe('hashRoute', () => {
  it('reads the route a hash names, with or without its slash', () => {
    expect(hashRoute('#/theme', ROUTES, 'palette')).toBe('theme');
    expect(hashRoute('#theme', ROUTES, 'palette')).toBe('theme');
  });

  it('falls back for an empty hash and one naming no route', () => {
    expect(hashRoute('', ROUTES, 'palette')).toBe('palette');
    expect(hashRoute('#/nowhere', ROUTES, 'palette')).toBe('palette');
  });
});

describe('useHashRoute', () => {
  afterEach(() => {
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('resolves the current hash against each render’s routes and fallback', () => {
    window.history.replaceState(null, '', '#/theme');
    const { result, rerender } = renderHook(
      ({ routes, fallback }: { routes: string[]; fallback: string }) => useHashRoute(routes, fallback),
      { initialProps: { routes: ['theme', 'palette'], fallback: 'palette' } },
    );
    expect(result.current).toBe('theme');
    rerender({ routes: ['palette'], fallback: 'palette' });
    expect(result.current).toBe('palette');
    rerender({ routes: ['other'], fallback: 'other' });
    expect(result.current).toBe('other');
  });

  it('reads a hash that changed before the listener was attached', () => {
    const { result } = renderHook(() => {
      useLayoutEffect(() => {
        window.history.replaceState(null, '', '#/theme');
        window.dispatchEvent(new Event('hashchange'));
      }, []);
      return useHashRoute(ROUTES, 'palette');
    });
    expect(result.current).toBe('theme');
  });
});

describe('useCanonicalHashRoute', () => {
  afterEach(() => {
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('rewrites a hash naming the current route another way, or no route, while on that route', () => {
    window.history.replaceState(null, '', '#/palette');
    const { result } = renderHook(() => useCanonicalHashRoute(ROUTES, 'palette'));
    expect(result.current).toBe('palette');
    for (const hash of ['#palette', '#/nowhere']) {
      act(() => {
        window.history.replaceState(null, '', hash);
        window.dispatchEvent(new Event('hashchange'));
      });
      expect(result.current).toBe('palette');
      expect(window.location.hash).toBe('#/palette');
    }
  });
});
