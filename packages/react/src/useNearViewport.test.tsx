import { act, cleanup, render } from '@testing-library/react';
import { useRef, useState, type RefObject } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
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

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
});

afterEach(() => {
  vi.restoreAllMocks();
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

test('looks at every clipped element on one shared timer, and asks the observer only about one that crossed', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const asked: Element[] = [];
    const reports: ((entries: Entry[]) => void)[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Entry[]) => void) { reports.push(cb); }
        observe(el: Element) { asked.push(el); }
        unobserve() {}
        disconnect() {}
      },
    );
    const { container, unmount } = render(<><Probe /><Probe /><Probe /></>);
    const tiles = [...container.children];
    const tops = [10, 10, 10];
    tiles.forEach((tile, i) => { tile.getBoundingClientRect = () => rect(tops[i]!, tops[i]! + 80) as DOMRect; });
    act(() => { for (const cb of reports) cb([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]); });
    expect(vi.getTimerCount()).toBe(1);
    asked.length = 0;
    tops[1] = 5000;
    vi.advanceTimersByTime(1000);
    expect(asked).toEqual([tiles[1]]);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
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
  expect(near()).toBe('false');
  act(() => report([{ isIntersecting: true, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  view.rerender(<Late show="none" />);
  view.rerender(<Late show="a" />);
  expect(near()).toBe('false');
});

function Tile() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '0px', false);
  return <div ref={ref}>{near ? <span>costly</span> : null}</div>;
}

test('hydrates the markup a server rendered with `initial` false, with no mismatch to recover from', async () => {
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

test('follows a replacement committed by a descendant', async () => {
  stubObserver();
  function Child({ target }: { target: RefObject<HTMLDivElement | null> }) {
    const [first, setFirst] = useState(true);
    return <div key={String(first)} ref={target}><button onClick={() => setFirst(false)}>Swap</button></div>;
  }
  function Owner() {
    const target = useRef<HTMLDivElement>(null);
    const isNear = useNearViewport(target, '0px', false);
    return <div data-near={String(isNear)}><Child target={target} /></div>;
  }
  const view = render(<Owner />);
  const initialReport = report;
  act(() => initialReport([{ isIntersecting: true, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
  expect(near()).toBe('true');
  await act(async () => { view.getByRole('button').click(); });
  expect(report).not.toBe(initialReport);
  expect(near()).toBe('false');
});

test('reobserves the same host after it is adopted by an iframe document', async () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const host = document.body.appendChild(document.createElement('div'));
  const nextDoc = iframe.contentDocument!;
  const roots: unknown[] = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(_callback: IntersectionObserverCallback, options: IntersectionObserverInit) { roots.push(options.root); }
    observe() {}
    disconnect() {}
  });
  function Owner() {
    const target = useRef(host);
    useNearViewport(target, '0px');
    return null;
  }
  const view = render(<Owner />);
  try {
    expect(roots).toEqual([document]);
    await act(async () => { nextDoc.body.append(host); });
    expect(roots).toEqual([document, nextDoc]);
  } finally {
    view.unmount();
    host.remove();
    iframe.remove();
  }
});

test('takes an intersecting report as near without measuring a box, and a boxless one read against the root as not', () => {
  stubObserver();
  vi.mocked(Element.prototype.getClientRects).mockReturnValue({ length: 0 } as unknown as DOMRectList);
  render(<Probe initial={false} />);
  act(() => report([{ isIntersecting: true, rootBounds: null, boundingClientRect: rect(0, 0) }]));
  expect(near()).toBe('true');
  act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(0, 0) }]));
  expect(near()).toBe('false');
});

test('asks again about a clipped element once a document scrollbar narrows the root', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let width = 800;
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockImplementation(() => width);
  const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (entries: Entry[]) => void) { report = cb; }
    observe = observe;
    unobserve() {}
    disconnect() {}
  });
  try {
    const { container } = render(<Probe />);
    container.firstElementChild!.getBoundingClientRect = () => rect(10, 90) as DOMRect;
    act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(10, 90) }]));
    observe.mockClear();
    vi.advanceTimersByTime(1000);
    expect(observe).not.toHaveBeenCalled();
    width = 785;
    vi.advanceTimersByTime(1000);
    expect(observe).toHaveBeenCalledOnce();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
});

test('hears a scroll inside the shadow tree a clipped element is in', () => {
  const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (entries: Entry[]) => void) { report = cb; }
    observe = observe;
    unobserve() {}
    disconnect() {}
  });
  const host = document.body.appendChild(document.createElement('div'));
  const container = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  const view = render(<Probe />, { container });
  act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]));
  observe.mockClear();
  container.dispatchEvent(new Event('scroll'));
  expect(observe).toHaveBeenCalledOnce();
  view.unmount();
  container.dispatchEvent(new Event('scroll'));
  expect(observe).toHaveBeenCalledOnce();
  host.remove();
});

test('hears a scroll in the shadow tree a clipped element is moved into by its slot', async () => {
  const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (entries: Entry[]) => void) { report = cb; }
    observe = observe;
    unobserve() {}
    disconnect() {}
  });
  const host = document.body.appendChild(document.createElement('div'));
  const outer = host.attachShadow({ mode: 'open' });
  outer.innerHTML = '<slot name="a"></slot><div><slot name="b"></slot></div>';
  const inner = outer.querySelector('div')!.attachShadow({ mode: 'open' });
  inner.innerHTML = '<section><slot></slot></section>';
  const container = host.appendChild(document.createElement('div'));
  container.slot = 'a';
  const view = render(<Probe />, { container });
  const clipped = () => act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]));
  clipped();
  await act(async () => { container.slot = 'b'; });
  clipped();
  observe.mockClear();
  inner.querySelector('section')!.dispatchEvent(new Event('scroll'));
  expect(observe).toHaveBeenCalledOnce();
  view.unmount();
  host.remove();
});

/** A pane in a shadow root, and where under `outer` the light DOM it lays out through its slot goes. */
function slottedPane(outer: Element, depth: number): { pane: Element; light: Element } {
  const host = outer.appendChild(document.createElement('div'));
  const pane = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  let slot: Element = pane.appendChild(document.createElement('slot'));
  if (depth > 1) {
    const inner = pane.appendChild(document.createElement('div'));
    inner.append(slot);
    inner.attachShadow({ mode: 'open' }).appendChild(document.createElement('slot'));
    slot = inner;
  }
  return { pane: depth > 1 ? slot.shadowRoot!.firstElementChild! : pane, light: host };
}

test.each([1, 2])('hears a scroll in the shadow tree a slotted element is laid out in, %i deep', (depth) => {
  const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (entries: Entry[]) => void) { report = cb; }
    observe = observe;
    unobserve() {}
    disconnect() {}
  });
  const { pane, light } = slottedPane(document.body, depth);
  const view = render(<Probe />, { container: light.appendChild(document.createElement('div')) });
  act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]));
  observe.mockClear();
  pane.dispatchEvent(new Event('scroll'));
  expect(observe).toHaveBeenCalledOnce();
  view.unmount();
  pane.dispatchEvent(new Event('scroll'));
  expect(observe).toHaveBeenCalledOnce();
  light.remove();
});

test("observes through the target's own window where the hook's has no observer", () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const iframe = document.body.appendChild(document.createElement('iframe'));
  (iframe.contentWindow as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(cb: (entries: Entry[]) => void) { report = cb; }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const doc = iframe.contentDocument!;
  const container = doc.body.appendChild(doc.createElement('div'));
  const view = render(<Probe />, { container });
  const shown = () => container.firstElementChild!.getAttribute('data-near');
  try {
    act(() => report([{ isIntersecting: false, rootBounds: ROOT, boundingClientRect: rect(2000, 2080) }]));
    expect(shown()).toBe('false');
  } finally {
    view.unmount();
    iframe.remove();
  }
});
