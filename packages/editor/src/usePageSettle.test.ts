import { act, renderHook } from '@testing-library/react';
import { fitViewToPage, type PlacedPage } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePageSettle } from './usePageSettle';

const A: PlacedPage = { id: 'a', width: 100, height: 100, x: 0, y: 0, index: 0 };
const B: PlacedPage = { id: 'b', width: 100, height: 100, x: 0, y: 400, index: 1 };
// A page fits at scale 3.52, so a view at scale 1 or 3.5 is zoomed out from it.
const DIMS = { width: 400, height: 400 };
// Shows world y 90–490: the bottom 10 of A, the gap, and the top 90 of B.
const BETWEEN: View = { x: 0, y: 90, scale: { x: 1, y: 1 } };
const pages = { placed: [A, B] };
const fit = (page: PlacedPage, from: View) => fitViewToPage(page, DIMS, from, { padding: 24 })!;

const pointer = (type: string, pointerId: number) => {
  act(() => { document.body.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId })); });
};

afterEach(() => { vi.useRealTimers(); });

describe('usePageSettle', () => {
  it('with single, settles a view between two pages onto the nearer after 150 ms', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    renderHook(() => usePageSettle(pages, BETWEEN, DIMS, setView, { paging: 'single' }));
    vi.advanceTimersByTime(149);
    expect(setView).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(setView).toHaveBeenCalledWith(fit(B, BETWEEN));
  });

  it('settles a view showing only the gap onto the nearest page', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    // World y 110–224: 10 below A, 176 above B.
    const gap: View = { x: 0, y: 110, scale: { x: 3.5, y: 3.5 } };
    renderHook(() => usePageSettle(pages, gap, DIMS, setView, { paging: 'single' }));
    vi.advanceTimersByTime(150);
    expect(setView).toHaveBeenCalledWith(fit(A, gap));
  });

  it('fits a page wider than ten views down to minScale', () => {
    vi.useFakeTimers();
    const huge = { placed: [{ ...A, width: 8000, height: 8000 }] };
    const settled = (minScale?: number) => {
      const setView = vi.fn();
      renderHook(() => usePageSettle(huge, { x: 0, y: 0, scale: { x: 0.02, y: 0.02 } }, DIMS, setView, { paging: 'single', padding: 0, minScale }));
      vi.advanceTimersByTime(150);
      return setView.mock.lastCall![0].scale.x;
    };
    expect(settled()).toBe(0.1);
    expect(settled(0.01)).toBe(0.05);
  });

  it('animates when the view it is handed can', () => {
    vi.useFakeTimers();
    const sink = { set: vi.fn(), animate: vi.fn() };
    renderHook(() => usePageSettle(pages, BETWEEN, DIMS, sink, { paging: 'single' }));
    vi.advanceTimersByTime(150);
    expect(sink.animate).toHaveBeenCalledWith(fit(B, BETWEEN));
    expect(sink.set).not.toHaveBeenCalled();
  });

  it('holds for a pointer already down when single paging turns on', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    const { rerender } = renderHook(({ paging }) => usePageSettle(pages, BETWEEN, DIMS, setView, { paging }), {
      initialProps: { paging: 'single' as 'single' | 'continuous' },
    });
    rerender({ paging: 'continuous' });
    pointer('pointerdown', 7);
    rerender({ paging: 'single' });
    vi.advanceTimersByTime(300);
    expect(setView).not.toHaveBeenCalled();
    pointer('pointerup', 7);
    vi.advanceTimersByTime(150);
    expect(setView).toHaveBeenCalledWith(fit(B, BETWEEN));
  });

  it('restarts its wait on each view change and holds while a pointer is down', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    const { rerender } = renderHook(({ view }) => usePageSettle(pages, view, DIMS, setView, { paging: 'single' }), {
      initialProps: { view: BETWEEN },
    });
    vi.advanceTimersByTime(100);
    rerender({ view: { ...BETWEEN, y: 91 } });
    vi.advanceTimersByTime(100);
    expect(setView).not.toHaveBeenCalled();
    pointer('pointerdown', 1);
    vi.advanceTimersByTime(500);
    expect(setView).not.toHaveBeenCalled();
    pointer('pointerup', 1);
    vi.advanceTimersByTime(149);
    expect(setView).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it('leaves a view already fitted to a page alone', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    renderHook(() => usePageSettle(pages, fit(A, BETWEEN), DIMS, setView, { paging: 'single' }));
    vi.advanceTimersByTime(1000);
    expect(setView).not.toHaveBeenCalled();
  });

  it('with continuous, never sets the view', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    renderHook(() => usePageSettle(pages, BETWEEN, DIMS, setView, { paging: 'continuous' }));
    vi.advanceTimersByTime(1000);
    pointer('pointerup', 1);
    vi.advanceTimersByTime(1000);
    expect(setView).not.toHaveBeenCalled();
  });

  it('holds while any finger of a pinch is still down', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    renderHook(() => usePageSettle(pages, BETWEEN, DIMS, setView, { paging: 'single' }));
    pointer('pointerdown', 1);
    pointer('pointerdown', 2);
    pointer('pointerup', 1);
    vi.advanceTimersByTime(500);
    expect(setView).not.toHaveBeenCalled();
    pointer('pointerup', 2);
    vi.advanceTimersByTime(150);
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it('lets go of the held pointers when the window loses focus', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    renderHook(() => usePageSettle(pages, BETWEEN, DIMS, setView, { paging: 'single' }));
    pointer('pointerdown', 1);
    act(() => { window.dispatchEvent(new Event('blur')); });
    vi.advanceTimersByTime(150);
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it('leaves a view zoomed in past the page fit where it is', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    const fitted = fit(B, BETWEEN);
    const s = fitted.scale.x * 4;
    // 4x the fit, looking at B's middle.
    const zoomed: View = { x: 40, y: 440, scale: { x: s, y: s } };
    renderHook(() => usePageSettle(pages, zoomed, DIMS, setView, { paging: 'single' }));
    vi.advanceTimersByTime(150);
    vi.advanceTimersByTime(1000);
    expect(setView).not.toHaveBeenCalled();
  });

  it('refits a view fitted to its page when the host shrinks, and leaves one zoomed in alone', () => {
    vi.useFakeTimers();
    const setView = vi.fn();
    const fitted = fit(A, BETWEEN);
    const small = { width: 200, height: 200 };
    const { rerender } = renderHook(({ view, dims }) => usePageSettle(pages, view, dims, setView, { paging: 'single' }), {
      initialProps: { view: fitted, dims: DIMS },
    });
    vi.advanceTimersByTime(150);
    expect(setView).not.toHaveBeenCalled();
    rerender({ view: fitted, dims: small });
    vi.advanceTimersByTime(150);
    expect(setView).toHaveBeenCalledWith(fitViewToPage(A, small, fitted, { padding: 24 })!);

    setView.mockClear();
    const zoomed = { ...fitted, scale: { x: fitted.scale.x * 2, y: fitted.scale.y * 2 } };
    rerender({ view: zoomed, dims: DIMS });
    vi.advanceTimersByTime(150);
    rerender({ view: zoomed, dims: small });
    vi.advanceTimersByTime(150);
    expect(setView).not.toHaveBeenCalled();
  });
});

it('preserves zoom past a mirrored page fit', () => {
  vi.useFakeTimers();
  const view = { x: 60, y: 0, scale: { x: -8, y: 8 } };
  const set = vi.fn();
  renderHook(() => usePageSettle(pages, view, DIMS, set, { paging: 'single' }));
  vi.advanceTimersByTime(150);
  expect(set).not.toHaveBeenCalled();
});

it('refits after a resize inside the first settle delay', () => {
  vi.useFakeTimers();
  const view = fit(A, BETWEEN);
  const set = vi.fn();
  const { rerender } = renderHook((dims) => usePageSettle(pages, view, dims, set, { paging: 'single' }),
    { initialProps: DIMS });
  rerender({ width: 300, height: 300 });
  vi.advanceTimersByTime(150);
  expect(set).toHaveBeenCalledWith(fitViewToPage(A, { width: 300, height: 300 }, view, { padding: 24 }));
});

it('refits the fitted page when widening reveals more of a large neighbor', () => {
  vi.useFakeTimers();
  const neighbor = { ...B, x: 110, y: 0, width: 1000, height: 1000 };
  const setView = vi.fn();
  const initial = { width: 200, height: 200 };
  const view = fitViewToPage(A, initial, BETWEEN, { padding: 0 })!;
  const { rerender } = renderHook((dims) => {
    usePageSettle({ placed: [A, neighbor] }, view, dims, setView, { paging: 'single', padding: 0 });
  }, { initialProps: initial });
  const wider = { ...initial, width: 1200 };
  rerender(wider);
  vi.advanceTimersByTime(150);
  expect(setView).toHaveBeenCalledWith(fitViewToPage(A, wider, view, { padding: 0 }));
});
