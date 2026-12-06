import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import { useNearViewport } from './useNearViewport';

// jsdom has no layout; the browser test covers real clipping and scrolling.

type Entry = { isIntersecting: boolean; rootBounds: DOMRectReadOnly | null; boundingClientRect: DOMRectReadOnly };
let report: (entries: Entry[]) => void = () => {};

const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 100 }) as DOMRectReadOnly;
const ROOT = rect(0, 600);

function stubObserver() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Entry[]) => void) { report = cb; }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

function Probe({ initial }: { initial?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '50%', initial);
  return <div ref={ref} data-near={String(near)} />;
}

const near = () => document.querySelector('[data-near]')?.getAttribute('data-near');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('answers true where the browser has no IntersectionObserver', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  render(<Probe initial={false} />);
  expect(near()).toBe('true');
});

test('holds `initial` until the observer first reports', () => {
  stubObserver();
  render(<Probe initial={false} />);
  expect(near()).toBe('false');
  act(() => report([{ isIntersecting: true, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  expect(near()).toBe('true');
});

test('counts an element inside the root as near even when a clip hides all of it', () => {
  stubObserver();
  render(<Probe initial={false} />);
  act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  expect(near()).toBe('true');
});

test('turns false again once the element leaves the root', () => {
  stubObserver();
  render(<Probe />);
  act(() => report([{ isIntersecting: true, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]));
  expect(near()).toBe('false');
});

test('watches the viewport of the document the element is in, as a popout window has its own', () => {
  let root: unknown = null;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Entry[]) => void, opts: { root?: unknown }) { report = cb; root = opts.root; }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const other = document.implementation.createHTMLDocument('popout');
  const container = other.createElement('div');
  other.body.append(container);
  render(<Probe initial={false} />, { container });
  expect(root).toBe(other);
});

test('a report queued before unmount leaves no scroll listener and wakes no observer', () => {
  let observes = 0;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Entry[]) => void) { report = cb; }
      observe() { observes++; }
      unobserve() {}
      disconnect() {}
    },
  );
  const { unmount } = render(<Probe />);
  unmount();
  const after = observes;
  // The spec delivers entries queued before `disconnect()`: this one is off-screen and clipped.
  report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]);
  document.dispatchEvent(new Event('scroll'));
  expect(observes).toBe(after);
});

test('observes an element that mounts after the hook, and the one that replaces it', () => {
  const observed: Element[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Entry[]) => void) { report = cb; }
      observe(el: Element) { observed.push(el); }
      unobserve() {}
      disconnect() {}
    },
  );
  function Late({ show }: { show: 'none' | 'a' | 'b' }) {
    const ref = useRef<HTMLDivElement>(null);
    const near = useNearViewport(ref, '0px', false);
    return show === 'none' ? null : <div key={show} ref={ref} data-near={String(near)} />;
  }
  const view = render(<Late show="none" />);
  expect(observed).toEqual([]);
  view.rerender(<Late show="a" />);
  const a = document.querySelector('[data-near]');
  expect(observed).toEqual([a]);
  act(() => report([{ isIntersecting: true, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  expect(near()).toBe('true');
  view.rerender(<Late show="b" />);
  expect(observed.at(-1)).not.toBe(a);
  expect(observed.at(-1)).toBe(document.querySelector('[data-near]'));
});

test('hydrates the markup a server rendered with `initial` false, with no mismatch to recover from', async () => {
  function Tile() {
    const ref = useRef<HTMLDivElement>(null);
    const near = useNearViewport(ref, '0px', false);
    return <div ref={ref}>{near ? <span>costly</span> : null}</div>;
  }
  vi.stubGlobal('IntersectionObserver', undefined);
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(<Tile />);
  stubObserver();
  const recovered: unknown[] = [];
  let root: Root | null = null;
  await act(async () => { root = hydrateRoot(container, <Tile />, { onRecoverableError: (e) => recovered.push(e) }); });
  expect(recovered).toEqual([]);
  act(() => root!.unmount());
  container.remove();
});
