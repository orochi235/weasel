/** The loop's own handle reaches its frame even when a descendant asks for a frame before the loop's effects run. */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { useVisibleRaf, type VisibleRaf } from './useVisibleRaf';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function Child({ loop }: { loop: VisibleRaf }) {
  useLayoutEffect(() => { loop.request(); }, [loop]);
  return null;
}

const seen: (VisibleRaf | null)[] = [];

function Parent() {
  // A clock that calls back before returning, as a test clock or a polyfill may.
  const loop = useVisibleRaf((_, self) => { seen.push(self); }, { requestFrame: (cb) => { cb(0); return 1; } });
  return <Child loop={loop} />;
}

it('hands the frame its handle when a child requests one synchronously on mount', () => {
  seen.length = 0;
  render(<Parent />);
  expect(seen).toHaveLength(1);
  expect(seen[0]).not.toBeNull();
  expect(typeof seen[0]?.request).toBe('function');
});

it('keeps a descendant request made during Strict Mode replay', () => {
  const queued = new Map<number, FrameRequestCallback>();
  let next = 0;
  function Owner() {
    const loop = useVisibleRaf(() => {}, {
      requestFrame: (cb) => { queued.set(++next, cb); return next; },
      cancelFrame: (id) => { queued.delete(id); },
    });
    return <Child loop={loop} />;
  }
  render(<StrictMode><Owner /></StrictMode>);
  expect([...queued.keys()]).toEqual([2]);
});

it('measures an offscreen target before a synchronous descendant request can run', () => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    disconnect() {}
  });
  const target = document.body.appendChild(document.createElement('div'));
  target.getBoundingClientRect = () => new DOMRect(0, 10_000, 20, 20);
  const frame = vi.fn();
  function Owner() {
    const loop = useVisibleRaf(frame, {
      target: () => target,
      requestFrame: (cb) => { cb(0); return 1; },
    });
    return <Child loop={loop} />;
  }
  const view = render(<Owner />);
  try {
    expect(frame).not.toHaveBeenCalled();
  } finally {
    view.unmount();
    target.remove();
  }
});
