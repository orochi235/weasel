import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { useEffect } from 'react';
import { Hideable } from './testing/hideable';
import { useElapsed, useElapsedRaf } from './useElapsed';
import type { VisibleRaf } from './useVisibleRaf';

let hidden = false;

beforeEach(() => {
  hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setHidden = (next: boolean) => {
  hidden = next;
  document.dispatchEvent(new Event('visibilitychange'));
};

/** A hand-cranked frame clock: `flush(ms)` advances it and runs the outstanding frame. */
function makeClock(origin = 5000) {
  let queued: FrameRequestCallback[] = [];
  let time = origin;
  return {
    requestFrame: (cb: FrameRequestCallback) => { queued.push(cb); return queued.length; },
    cancelFrame: () => { queued = []; },
    advance(ms: number) { time += ms; },
    flush(ms = 16) {
      time += ms;
      const due = queued;
      queued = [];
      for (const cb of due) cb(time);
    },
  };
}

describe('useElapsed', () => {
  it('counts from its first frame, whatever the clock origin and refresh rate', () => {
    for (const [ms, frames] of [[1000 / 60, 120], [1000 / 120, 240]] as const) {
      const clock = makeClock();
      const { result, unmount } = renderHook(() => useElapsed(clock));
      act(() => { clock.flush(ms); });
      for (let i = 0; i < frames; i++) act(() => { clock.flush(ms); });
      expect(result.current).toBeCloseTo(2000, 5);
      unmount();
    }
  });

  it('leaves out the time spent hidden', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useElapsed(clock));
    act(() => { clock.flush(); });
    act(() => { clock.flush(100); });
    expect(result.current).toBe(100);
    act(() => { setHidden(true); });
    clock.advance(60 * 60 * 1000);
    act(() => { setHidden(false); });
    act(() => { clock.flush(16); });
    expect(result.current).toBe(100);
    act(() => { clock.flush(50); });
    expect(result.current).toBe(150);
  });

  it('goes on counting after a Suspense boundary hides and shows it, without the time between', () => {
    const clock = makeClock();
    let elapsed = -1;
    const Clock = () => {
      const ms = useElapsed(clock);
      useEffect(() => { elapsed = ms; });
      return null;
    };
    const tree = (hide: boolean) => <Hideable hidden={hide}><Clock /></Hideable>;
    const { rerender } = render(tree(false));
    act(() => { clock.flush(); });
    act(() => { clock.flush(100); });
    expect(elapsed).toBe(100);
    rerender(tree(true));
    act(() => { clock.flush(60 * 60 * 1000); });
    rerender(tree(false));
    act(() => { clock.flush(16); });
    act(() => { clock.flush(50); });
    expect(elapsed).toBe(150);
  });

  it('counts only frame intervals across a swap to a clock with another origin', () => {
    const first = makeClock(100);
    const second = makeClock(100_000);
    const { result, rerender } = renderHook(({ clock }) => useElapsed(clock), { initialProps: { clock: first } });
    act(() => { first.flush(); });
    act(() => { first.flush(40); });
    expect(result.current).toBe(40);
    rerender({ clock: second });
    act(() => { second.flush(16); });
    act(() => { second.flush(16); });
    expect(result.current).toBe(56);
  });
});

describe('useElapsedRaf', () => {
  it('still runs the caller’s own onResume', () => {
    const clock = makeClock();
    const onResume = vi.fn();
    const seen: number[] = [];
    const { result } = renderHook(() => useElapsedRaf((ms, loop) => { seen.push(ms); loop.request(); }, { ...clock, onResume }));
    act(() => { result.current.request(); });
    act(() => { clock.flush(); });
    act(() => { clock.flush(40); });
    act(() => { setHidden(true); });
    act(() => { setHidden(false); });
    expect(onResume).toHaveBeenCalledTimes(1);
    act(() => { clock.flush(1000); });
    expect(seen).toEqual([0, 40, 40]);
  });

  it('leaves out a Suspense hide that falls between two one-shot requests', () => {
    const clock = makeClock();
    const seen: number[] = [];
    let loop: VisibleRaf | null = null;
    const Timer = () => {
      loop = useElapsedRaf((ms) => { seen.push(ms); }, clock);
      return null;
    };
    const tree = (hide: boolean) => <Hideable hidden={hide}><Timer /></Hideable>;
    const { rerender } = render(tree(false));
    const step = (ms: number) => act(() => { loop!.request(); clock.flush(ms); });
    step(16);
    step(100);
    rerender(tree(true));
    clock.advance(60 * 60 * 1000);
    rerender(tree(false));
    step(16);
    step(50);
    expect(seen).toEqual([0, 100, 100, 150]);
  });
});

it('keeps elapsed time across a move to another window’s default clock', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const first = makeClock(100);
  const second = makeClock(100_000);
  vi.stubGlobal('requestAnimationFrame', first.requestFrame);
  vi.stubGlobal('cancelAnimationFrame', first.cancelFrame);
  const doc = iframe.contentDocument!;
  const view = iframe.contentWindow!;
  view.requestAnimationFrame = second.requestFrame;
  view.cancelAnimationFrame = second.cancelFrame;
  Object.defineProperty(doc, 'hidden', { value: false });
  const local = document.body.appendChild(document.createElement('div'));
  const remote = doc.body.appendChild(doc.createElement('div'));
  const { result, rerender, unmount } = renderHook(({ target }) => useElapsed({ target: () => target }), {
    initialProps: { target: local },
  });
  try {
    act(() => first.flush());
    act(() => first.flush(40));
    expect(result.current).toBe(40);
    rerender({ target: remote });
    act(() => second.flush());
    expect(result.current).toBe(40);
    act(() => second.flush(20));
    expect(result.current).toBe(60);
  } finally {
    unmount();
    local.remove();
    iframe.remove();
  }
});
