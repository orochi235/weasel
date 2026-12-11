/** A loop whose target a descendant re-points without the host rendering again. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { type RefObject, useRef, useState } from 'react';
import { useVisibleRaf, type VisibleRaf } from './useVisibleRaf';

let report: IntersectionObserverCallback | null = null;
let observed: Element[] = [];

beforeEach(() => {
  observed = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { report = cb; }
    observe(el: Element) { observed.push(el); }
    unobserve(el: Element) { observed = observed.filter((o) => o !== el); }
    disconnect() { observed = []; }
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('resumes a suspended loop when a descendant points its target ref at a new element', async () => {
  const queued: FrameRequestCallback[] = [];
  const clock = { requestFrame: (cb: FrameRequestCallback) => queued.push(cb), cancelFrame: () => {} };
  const frame = vi.fn();
  let loop!: VisibleRaf;
  let swap!: () => void;
  function Child({ target }: { target: RefObject<HTMLDivElement | null> }) {
    const [moved, setMoved] = useState(false);
    swap = () => setMoved(true);
    return <><div ref={moved ? undefined : target} />{moved && <div ref={target} />}</>;
  }
  function Parent() {
    const target = useRef<HTMLDivElement | null>(null);
    loop = useVisibleRaf(frame, { ...clock, target });
    return <Child target={target} />;
  }
  render(<Parent />);
  act(() => { report!([{ isIntersecting: false, target: observed.at(-1) } as IntersectionObserverEntry], null as never); });
  act(() => { loop.request(); });
  expect(queued).toHaveLength(0);
  await act(async () => { swap(); });
  act(() => { for (const cb of queued.splice(0)) cb(16); });
  expect(frame).toHaveBeenCalledTimes(1);
});
