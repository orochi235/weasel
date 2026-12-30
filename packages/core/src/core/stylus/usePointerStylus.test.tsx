import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { usePointerStylus } from './usePointerStylus';

function dispatchMove(target: EventTarget, init: Partial<PointerEvent>) {
  const e = new Event('pointermove', { bubbles: true });
  Object.assign(e, {
    pressure: 0.5,
    tiltX: 0,
    tiltY: 0,
    twist: 0,
    pointerType: 'mouse',
    clientX: 0,
    clientY: 0,
    ...init,
  });
  target.dispatchEvent(e);
}

describe('usePointerStylus', () => {
  it('reports the latest pen pressure on pointermove', () => {
    const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: Infinity }));
    expect(result.current.pressure).toBe(0);
    act(() => {
      dispatchMove(window, { pointerType: 'pen', pressure: 0.6, tiltX: -5 });
    });
    expect(result.current.pressure).toBeCloseTo(0.6);
    expect(result.current.tiltX).toBe(-5);
    expect(result.current.isStylus).toBe(true);
    expect(result.current.pointerType).toBe('pen');
  });

  describe('on a controlled clock', () => {
    // The throttle reads `performance.now()`; on the wall clock a loaded run can
    // let 1/30 s pass between two back-to-back dispatches.
    beforeEach(() => { vi.useFakeTimers({ toFake: ['performance'] }); });
    afterEach(() => { vi.useRealTimers(); });

    it('throttles updates by maxFps', () => {
      const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: 30 }));
      act(() => {
        dispatchMove(window, { pointerType: 'pen', pressure: 0.1 });
      });
      expect(result.current.pressure).toBeCloseTo(0.1);

      vi.advanceTimersByTime(20);
      act(() => {
        dispatchMove(window, { pointerType: 'pen', pressure: 0.9 });
      });
      expect(result.current.pressure).toBeCloseTo(0.1);

      vi.advanceTimersByTime(14);
      act(() => {
        dispatchMove(window, { pointerType: 'pen', pressure: 0.7 });
      });
      expect(result.current.pressure).toBeCloseTo(0.7);
    });

    it('commits the last throttled sample once the gap has passed', () => {
      vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
      const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: 30 }));
      act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.1 }); });
      vi.advanceTimersByTime(20);
      act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.9 }); });
      expect(result.current.pressure).toBeCloseTo(0.1);
      act(() => { vi.advanceTimersByTime(14); });
      expect(result.current.pressure).toBeCloseTo(0.9);
    });

    it('drops a queued mouse sample when the hook switches to pen only', () => {
      vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
      const { result, rerender } = renderHook(({ stylusOnly }) =>
        usePointerStylus(undefined, { maxFps: 30, stylusOnly }), { initialProps: { stylusOnly: false } });
      act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.2 }); });
      vi.advanceTimersByTime(20);
      act(() => { dispatchMove(window, { pointerType: 'mouse', pressure: 0.5 }); });
      rerender({ stylusOnly: true });
      act(() => { vi.advanceTimersByTime(14); });
      expect(result.current.pointerType).toBe('pen');
      expect(result.current.pressure).toBe(0.2);
    });

    it('holds the last throttled sample for the whole of a gap longer than one timer holds', () => {
      vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
      const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: 1000 / 2 ** 32 }));
      act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.1 }); });
      vi.advanceTimersByTime(1);
      act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.9 }); });
      act(() => { vi.advanceTimersByTime(1); });
      expect(result.current.pressure).toBeCloseTo(0.1);
    });

    it('commits the first move even when the clock reads zero', () => {
      const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: 30 }));
      expect(performance.now()).toBe(0);
      act(() => {
        dispatchMove(window, { pointerType: 'pen', pressure: 0.3 });
      });
      expect(result.current.pressure).toBeCloseTo(0.3);
    });
  });

  it('stylusOnly: ignores non-pen events', () => {
    const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: Infinity, stylusOnly: true }));
    act(() => {
      dispatchMove(window, { pointerType: 'mouse', pressure: 0.8 });
    });
    expect(result.current.pressure).toBe(0);
    act(() => {
      dispatchMove(window, { pointerType: 'pen', pressure: 0.4 });
    });
    expect(result.current.pressure).toBeCloseTo(0.4);
  });

  // As a browser dispatches them: to the element entered, without bubbling, never to `window`.
  const hover = (target: EventTarget, type: 'pointerenter' | 'pointerleave', pointerId = 1, pointerType = 'pen') => {
    const e = new Event(type, { bubbles: false });
    Object.assign(e, { pointerId, pointerType });
    target.dispatchEvent(e);
  };

  it('keeps hover while any eligible pointer stays over the target', () => {
    const target = document.createElement('div');
    const { result, rerender } = renderHook(({ stylusOnly }) =>
      usePointerStylus(target, { stylusOnly }), { initialProps: { stylusOnly: false } });
    act(() => {
      hover(target, 'pointerenter', 1, 'mouse');
      hover(target, 'pointerenter', 2, 'touch');
      hover(target, 'pointerleave', 2, 'touch');
    });
    expect(result.current.hovering).toBe(true);
    rerender({ stylusOnly: true });
    expect(result.current.hovering).toBe(false);
    act(() => { hover(target, 'pointerleave', 1, 'mouse'); });
    rerender({ stylusOnly: false });
    expect(result.current.hovering).toBe(false);
  });

  it('tracks hover over the page with no target', () => {
    const { result } = renderHook(() => usePointerStylus(undefined, { maxFps: Infinity }));
    expect(result.current.hovering).toBe(false);
    act(() => { hover(document.documentElement, 'pointerenter'); });
    expect(result.current.hovering).toBe(true);
    act(() => { hover(document.documentElement, 'pointerleave'); });
    expect(result.current.hovering).toBe(false);
  });

  it('binds to a ref\'s element once it is attached, and follows it when it changes', () => {
    const first = document.createElement('div');
    const second = document.createElement('div');
    const ref: { current: HTMLElement | null } = { current: null };
    const { result, rerender } = renderHook(() => usePointerStylus(ref, { maxFps: Infinity }));
    act(() => { dispatchMove(window, { pointerType: 'pen', pressure: 0.3 }); });
    expect(result.current.pressure).toBe(0);
    ref.current = first;
    rerender();
    act(() => { dispatchMove(first, { pointerType: 'pen', pressure: 0.4 }); });
    expect(result.current.pressure).toBeCloseTo(0.4);
    ref.current = second;
    rerender();
    act(() => { dispatchMove(first, { pointerType: 'pen', pressure: 0.9 }); });
    expect(result.current.pressure).toBeCloseTo(0.4);
    act(() => { dispatchMove(second, { pointerType: 'pen', pressure: 0.7 }); });
    expect(result.current.pressure).toBeCloseTo(0.7);
  });

  it('stops hovering when it moves off a hovered element', () => {
    const first = document.createElement('div');
    const second = document.createElement('div');
    const { result, rerender } = renderHook(({ target }) => usePointerStylus(target, { maxFps: Infinity }), {
      initialProps: { target: first },
    });
    act(() => { hover(first, 'pointerenter'); });
    expect(result.current.hovering).toBe(true);
    rerender({ target: second });
    expect(result.current.hovering).toBe(false);
  });

  it('listens to nothing while handed a null element, as for an empty ref', () => {
    const el = document.createElement('div');
    const { result, rerender } = renderHook(({ target }) => usePointerStylus(target, { maxFps: Infinity }), {
      initialProps: { target: null as Element | null },
    });
    act(() => {
      dispatchMove(window, { pointerType: 'pen', pressure: 0.3 });
      hover(document.documentElement, 'pointerenter');
    });
    expect(result.current.pressure).toBe(0);
    expect(result.current.hovering).toBe(false);
    rerender({ target: el });
    act(() => { dispatchMove(el, { pointerType: 'pen', pressure: 0.4 }); });
    expect(result.current.pressure).toBeCloseTo(0.4);
  });

  it('filters by the committed options, not an abandoned render\'s', () => {
    function Probe({ stylusOnly }: { stylusOnly: boolean }) {
      usePointerStylus(undefined, { maxFps: Infinity, stylusOnly });
      return null;
    }
    renderThenAbandon(false, true, (stylusOnly) => <Probe stylusOnly={stylusOnly} />);
    // A proxy: the abandoned transition holds the root, so the state this move
    // sets never renders. The throttle clock is read only by a move that
    // passed the `stylusOnly` filter.
    const now = vi.spyOn(performance, 'now');
    try {
      act(() => { dispatchMove(window, { pointerType: 'mouse', pressure: 0.4 }); });
      expect(now).toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });

  it('listens on an element of another window, and on an SVG element', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const popout = frame.contentDocument!.createElement('div');
    frame.contentDocument!.body.appendChild(popout);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    document.body.appendChild(svg);
    for (const el of [popout, svg]) {
      const { result, unmount } = renderHook(() => usePointerStylus(el, { maxFps: Infinity }));
      act(() => { dispatchMove(el, { pointerType: 'pen', pressure: 0.4 }); });
      expect(result.current.pressure).toBeCloseTo(0.4);
      unmount();
    }
    frame.remove();
    svg.remove();
  });
});
