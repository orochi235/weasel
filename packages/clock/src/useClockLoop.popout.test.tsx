/**
 * useClockLoop with clocks shown in a popout while the opener is hidden, and targets moved between windows while the
 * loop sleeps. jsdom fires no IntersectionObserver, runs no frames and never hides a document, so all three are
 * hand-cranked: an observer stub, a frame queue per window, and a `hidden` each test sets.
 */

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClock } from './clock';
import { type ClockRegistry, createClockRegistry } from './registry';
import { useClockLoop } from './useClockLoop';

interface Watcher {
  cb: IntersectionObserverCallback;
  els: Element[];
}
let watchers: Watcher[] = [];

class StubObserver {
  private readonly watcher: Watcher;
  constructor(cb: IntersectionObserverCallback) {
    this.watcher = { cb, els: [] };
    watchers.push(this.watcher);
  }
  observe(el: Element) {
    this.watcher.els.push(el);
  }
  unobserve(el: Element) {
    this.watcher.els = this.watcher.els.filter((o) => o !== el);
  }
  disconnect() {
    this.watcher.els = [];
  }
}

const setIntersecting = (el: Element, next: boolean) =>
  act(() => {
    for (const { cb, els } of watchers) {
      if (els.includes(el)) cb([{ target: el, isIntersecting: next } as IntersectionObserverEntry], null as never);
    }
  });

/** A frame queue standing in for one window's `requestAnimationFrame`. */
function makeFrames() {
  let next = 1;
  const queued = new Map<number, FrameRequestCallback>();
  return {
    request: (cb: FrameRequestCallback) => {
      const id = next++;
      queued.set(id, cb);
      return id;
    },
    cancel: (id: number) => void queued.delete(id),
    get pending() {
      return queued.size;
    },
    flushAt(t: number) {
      act(() => {
        const due = [...queued.values()];
        queued.clear();
        for (const cb of due) cb(t);
      });
    },
  };
}

/** Makes `doc` report `hidden` as the returned setter says, announcing each change as a browser does. */
function hideable(doc: Document) {
  let hidden = false;
  Object.defineProperty(doc, 'hidden', { configurable: true, get: () => hidden });
  return (next: boolean) =>
    act(() => {
      hidden = next;
      doc.dispatchEvent(new Event('visibilitychange'));
    });
}

/** A same-origin popout: its document, a `hidden` setter for it, and the frame queue its window runs. */
function popout() {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const doc = iframe.contentDocument!;
  const view = iframe.contentWindow as Window & typeof globalThis;
  const frames = makeFrames();
  Object.defineProperty(view, 'IntersectionObserver', { configurable: true, value: StubObserver });
  Object.defineProperty(view, 'requestAnimationFrame', { configurable: true, value: frames.request });
  Object.defineProperty(view, 'cancelAnimationFrame', { configurable: true, value: frames.cancel });
  return { doc, frames, setHidden: hideable(doc) };
}

function Host({ registry, frames }: { registry: ClockRegistry; frames?: ReturnType<typeof makeFrames> }) {
  useClockLoop(registry, frames && { requestFrame: frames.request, cancelFrame: frames.cancel });
  return null;
}

let setOpenerHidden: (next: boolean) => void;

beforeEach(() => {
  watchers = [];
  vi.stubGlobal('IntersectionObserver', StubObserver);
  setOpenerHidden = hideable(document);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // The opener's own `hidden` back to jsdom's.
  delete (document as { hidden?: boolean }).hidden;
  document.body.replaceChildren();
});

describe('useClockLoop with the opener hidden', () => {
  it('runs a clock shown in a visible popout, and skips one shown only in the opener', () => {
    const { doc } = popout();
    const remote = doc.body.appendChild(doc.createElement('div'));
    const local = document.body.appendChild(document.createElement('div'));
    const frames = makeFrames();
    const registry = createClockRegistry();
    const shown = createClock({ rate: 1 });
    const behind = createClock({ rate: 1 });
    registry.register('remote', shown, () => remote);
    registry.register('local', behind, () => local);
    render(<Host registry={registry} frames={frames} />);
    frames.flushAt(0);
    frames.flushAt(16);
    expect([shown.clock.elapsed, behind.clock.elapsed]).toEqual([16, 16]);
    setOpenerHidden(true);
    for (let t = 32; t <= 96; t += 16) frames.flushAt(t);
    expect(shown.clock.elapsed).toBe(96);
    expect(behind.clock.elapsed).toBe(16);
  });

  it('stops once the popout is hidden too, and runs on without a jump once it is shown', () => {
    const { doc, setHidden } = popout();
    const remote = doc.body.appendChild(doc.createElement('div'));
    const frames = makeFrames();
    const registry = createClockRegistry();
    const handle = createClock({ rate: 1 });
    registry.register('remote', handle, () => remote);
    render(<Host registry={registry} frames={frames} />);
    frames.flushAt(0);
    frames.flushAt(16);
    setOpenerHidden(true);
    setHidden(true);
    for (let t = 32; t <= 2000; t += 16) frames.flushAt(t);
    expect(handle.clock.elapsed).toBe(16);
    expect(frames.pending).toBe(0);
    setHidden(false);
    expect(frames.pending).toBe(1);
    frames.flushAt(2016);
    frames.flushAt(2032);
    expect(handle.clock.elapsed).toBe(32);
  });

  it("moves to the popout's frames and back, rebasing so neither move arrives as a jump", () => {
    const { doc, frames: remoteFrames } = popout();
    const remote = doc.body.appendChild(doc.createElement('div'));
    const own = makeFrames();
    vi.stubGlobal('requestAnimationFrame', own.request);
    vi.stubGlobal('cancelAnimationFrame', own.cancel);
    const registry = createClockRegistry();
    const handle = createClock({ rate: 1 });
    registry.register('remote', handle, () => remote);
    render(<Host registry={registry} />);
    own.flushAt(100_000);
    own.flushAt(100_016);
    expect(handle.clock.elapsed).toBe(16);
    setOpenerHidden(true);
    // The popout's timestamps count from its own origin, far from the opener's: its first frame is skipped and its
    // second only records the time.
    for (let t = 5; t <= 37; t += 16) remoteFrames.flushAt(t);
    expect(handle.clock.elapsed).toBe(32);
    setOpenerHidden(false);
    expect(remoteFrames.pending).toBe(0);
    for (let t = 200_000; t <= 200_032; t += 16) own.flushAt(t);
    expect(handle.clock.elapsed).toBe(48);
  });
});

describe('useClockLoop and a target adopted into another window while the loop sleeps', () => {
  it('runs the clock again once the target lands in view there', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { doc } = popout();
      const el = document.body.appendChild(document.createElement('div'));
      const frames = makeFrames();
      const registry = createClockRegistry();
      const handle = createClock({ rate: 1 });
      registry.register('t1', handle, () => el);
      render(<Host registry={registry} frames={frames} />);
      frames.flushAt(0);
      setIntersecting(el, false);
      frames.flushAt(16);
      expect(frames.pending).toBe(0);
      doc.body.appendChild(doc.adoptNode(el));
      act(() => void vi.advanceTimersByTime(300));
      expect(frames.pending).toBe(1);
      frames.flushAt(32);
      frames.flushAt(48);
      expect(handle.clock.elapsed).toBe(16);
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for the new window to report a target that lands out of view, then runs it', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { doc } = popout();
      const el = document.body.appendChild(document.createElement('div'));
      const frames = makeFrames();
      const registry = createClockRegistry();
      const handle = createClock({ rate: 1 });
      registry.register('t1', handle, () => el);
      render(<Host registry={registry} frames={frames} />);
      frames.flushAt(0);
      setIntersecting(el, false);
      frames.flushAt(16);
      el.getBoundingClientRect = () => ({ top: 1e6, bottom: 1e6 + 10, left: 0, right: 10 }) as DOMRect;
      doc.body.appendChild(doc.adoptNode(el));
      act(() => void vi.advanceTimersByTime(1000));
      expect(frames.pending).toBe(0);
      setIntersecting(el, true);
      expect(frames.pending).toBe(1);
      frames.flushAt(32);
      frames.flushAt(48);
      expect(handle.clock.elapsed).toBe(16);
    } finally {
      vi.useRealTimers();
    }
  });
});
