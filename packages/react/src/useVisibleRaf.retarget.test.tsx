/** A loop whose target a descendant re-points without the host rendering again. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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

const placed = (top: number): HTMLElement => {
  const el = document.body.appendChild(document.createElement('div'));
  el.getBoundingClientRect = () => new DOMRect(0, top, 10, 10);
  return el;
};

it('goes by the element its target names when the frame runs, not when it was requested', () => {
  const [shown, offscreen] = [placed(0), placed(10_000)];
  const target = { current: shown };
  const queued: FrameRequestCallback[] = [];
  const frame = vi.fn();
  let loop!: VisibleRaf;
  function Owner() {
    loop = useVisibleRaf(frame, { target, requestFrame: (cb) => queued.push(cb), cancelFrame: () => {} });
    return null;
  }
  const view = render(<Owner />);
  const step = () => act(() => { for (const cb of queued.splice(0)) cb(16); });
  try {
    act(() => loop.request());
    target.current = offscreen;
    step();
    expect(frame).not.toHaveBeenCalled();
    expect(loop.isVisible()).toBe(false);
    target.current = shown;
    expect(loop.isVisible()).toBe(true);
    act(() => report!([{ isIntersecting: true, target: shown } as unknown as IntersectionObserverEntry], null as never));
    step();
    expect(frame).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    shown.remove();
    offscreen.remove();
  }
});

it('keeps the request of a paint loop an update points offscreen in the same frame', () => {
  const [shown, offscreen] = [placed(0), placed(10_000)];
  const queued = new Map<number, FrameRequestCallback>();
  let handle = 0;
  const clock = {
    requestFrame: (cb: FrameRequestCallback) => { queued.set(++handle, cb); return handle; },
    cancelFrame: (id: number) => { queued.delete(id); },
  };
  const paint = vi.fn();
  let paintLoop!: VisibleRaf;
  let updateLoop!: VisibleRaf;
  let point!: (el: Element) => void;
  function Painter() {
    const [el, setEl] = useState<Element>(shown);
    const target = useRef<Element | null>(null);
    useLayoutEffect(() => { target.current = el; }, [el]);
    point = setEl;
    paintLoop = useVisibleRaf(paint, { ...clock, target });
    return null;
  }
  function Updater() {
    updateLoop = useVisibleRaf(() => flushSync(() => point(offscreen)), { ...clock, phase: 'update' });
    return null;
  }
  const view = render(<><Painter /><Updater /></>);
  const step = (time: number) => {
    const due = [...queued.values()];
    queued.clear();
    for (const cb of due) cb(time);
  };
  try {
    act(() => { paintLoop.request(); updateLoop.request(); });
    step(16);
    expect(paint).not.toHaveBeenCalled();
    act(() => point(shown));
    step(32);
    expect(paint).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    shown.remove();
    offscreen.remove();
  }
});
