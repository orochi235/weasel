import { renderHook } from '@testing-library/react';
import type { View } from '@weasel-js/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useHoldContentUnderChrome } from './useHoldContentUnderChrome';

describe('useHoldContentUnderChrome', () => {
  it('pans the view as far as the strip grew or shrank, in world units', () => {
    // jsdom has no layout, so the strip's height is stubbed.
    const el = document.createElement('div');
    let height = 0;
    Object.defineProperty(el, 'offsetHeight', { get: () => height });
    const ref: { current: HTMLElement | null } = { current: null };
    let view: View = { x: 0, y: 10, scale: { x: 2, y: 2 } };
    const setView = vi.fn((next: View | ((v: View) => View)) => {
      view = typeof next === 'function' ? next(view) : next;
    });

    const { rerender } = renderHook(({ shown }) => useHoldContentUnderChrome(ref, setView, shown ? 'strip' : ''), {
      initialProps: { shown: false },
    });
    expect(setView).not.toHaveBeenCalled();

    height = 32;
    ref.current = el;
    rerender({ shown: true });
    expect(view.y).toBe(26);

    ref.current = null;
    rerender({ shown: false });
    expect(view.y).toBe(10);
  });

  it('pans when a row joins a strip that was already shown', () => {
    const el = document.createElement('div');
    let height = 32;
    Object.defineProperty(el, 'offsetHeight', { get: () => height });
    let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const setView = vi.fn((next: View | ((v: View) => View)) => {
      view = typeof next === 'function' ? next(view) : next;
    });
    const { rerender } = renderHook(({ rows }) => useHoldContentUnderChrome({ current: el }, setView, rows), {
      initialProps: { rows: 'tool' },
    });
    height = 64;
    rerender({ rows: 'character tool' });
    expect(view.y).toBe(32);
  });

  it("pans by the strip's own height under an ancestor that scales it", () => {
    const el = document.createElement('div');
    let height = 0;
    // The transform doubles height and leaves width unchanged.
    el.getBoundingClientRect = () => ({ height, width: 100 } as DOMRect);
    Object.defineProperty(el, 'offsetWidth', { value: 100 });
    Object.defineProperty(el, 'offsetHeight', { get: () => height / 2 });
    let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const setView = vi.fn((next: View | ((v: View) => View)) => {
      view = typeof next === 'function' ? next(view) : next;
    });
    const { rerender } = renderHook(({ rows }) => useHoldContentUnderChrome({ current: el }, setView, rows), {
      initialProps: { rows: '' },
    });
    height = 64;
    rerender({ rows: 'tool' });
    expect(view.y).toBe(32);
  });

  describe('when the strip resizes with no row change', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('pans a later row change by that change alone', () => {
      const observed: (() => void)[] = [];
      const observe = vi.fn();
      const disconnect = vi.fn();
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb: () => void) { observed.push(cb); }
        observe = observe;
        disconnect = disconnect;
      });
      const el = document.createElement('div');
      let height = 32;
      Object.defineProperty(el, 'offsetHeight', { get: () => height });
      let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
      const setView = vi.fn((next: View | ((v: View) => View)) => {
        view = typeof next === 'function' ? next(view) : next;
      });
      const ref: { current: HTMLElement | null } = { current: null };
      const { rerender } = renderHook(({ rows }) => useHoldContentUnderChrome(ref, setView, rows), {
        initialProps: { rows: '' },
      });
      ref.current = el;
      rerender({ rows: 'wide' });
      expect(observe).toHaveBeenCalledWith(el);
      setView.mockClear();
      // The window narrows and the row wraps onto a second line.
      height = 64;
      for (const cb of observed) cb();
      expect(setView).not.toHaveBeenCalled();
      // A tool whose row is one line.
      height = 32;
      rerender({ rows: 'narrow' });
      expect(view.y).toBe(0);

      const replacement = document.createElement('div');
      Object.defineProperty(replacement, 'offsetHeight', { value: 48 });
      ref.current = replacement;
      rerender({ rows: 'narrow' });
      expect(view.y).toBe(16);
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenLastCalledWith(replacement);
    });
  });
});
