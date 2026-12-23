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

it('notices removal after an offscreen target moves between shadow roots', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const other = document.body.appendChild(document.createElement('div'));
  const first = host.attachShadow({ mode: 'open' });
  const second = other.attachShadow({ mode: 'open' });
  const target = first.appendChild(document.createElement('div'));
  target.getBoundingClientRect = () => new DOMRect(0, 10_000, 10, 10);
  const requestFrame = vi.fn(() => 1);
  let loop!: VisibleRaf;
  function Owner() {
    loop = useVisibleRaf(() => {}, { target: () => target, requestFrame });
    return null;
  }
  const view = render(<Owner />);
  try {
    act(() => loop.request());
    expect(requestFrame).not.toHaveBeenCalled();
    await act(async () => { second.append(target); });
    expect(requestFrame).not.toHaveBeenCalled();
    await act(async () => { target.remove(); });
    expect(requestFrame).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    host.remove();
    other.remove();
  }
});

it('detects a first target arriving in a known document while the loop is suspended', async () => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  let target: Element | null = null;
  let loop!: VisibleRaf;
  const requestFrame = vi.fn(() => 1);
  function Owner() {
    loop = useVisibleRaf(() => {}, { target: () => target, requestFrame });
    return null;
  }
  const view = render(<Owner />);
  try {
    act(() => loop.request());
    expect(requestFrame).not.toHaveBeenCalled();
    await act(async () => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      target = document.body.appendChild(document.createElement('div'));
    });
    expect(requestFrame).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    (target as Element | null)?.remove();
    delete (document as { hidden?: boolean }).hidden;
  }
});

it('drops a report queued for an earlier observation of the element it observes again', () => {
  const [a, b] = ['a', 'b'].map(() => document.body.appendChild(document.createElement('div')));
  const target = { current: a };
  const queued: FrameRequestCallback[] = [];
  const frame = vi.fn();
  let loop!: VisibleRaf;
  function Owner() {
    loop = useVisibleRaf(frame, { target, requestFrame: (cb) => queued.push(cb), cancelFrame: () => { queued.length = 0; } });
    return null;
  }
  const view = render(<Owner />);
  try {
    const firstReport = report!;
    for (const el of [b, a]) {
      target.current = el;
      act(() => loop.request());
    }
    act(() => firstReport([{ isIntersecting: false, target: a } as unknown as IntersectionObserverEntry], null as never));
    expect(loop.isVisible()).toBe(true);
    expect(queued).toHaveLength(1);
  } finally {
    view.unmount();
    a.remove();
    b.remove();
  }
});
