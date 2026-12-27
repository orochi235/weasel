import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchElementMove } from './watchElementMove';

/** Observers that hand their callback to the test, and count how many are still connected. */
function observers() {
  const live = new Set<object>();
  const callbacks: IntersectionObserverCallback[] = [];
  const built: object[] = [];
  class FakeIO {
    constructor(readonly cb: IntersectionObserverCallback) { callbacks.push(cb); built.push(this); }
    observe() { live.add(this); }
    disconnect() { live.delete(this); }
  }
  class FakeRO {
    observe() { live.add(this); }
    disconnect() { live.delete(this); }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO);
  vi.stubGlobal('ResizeObserver', FakeRO);
  const element = document.createElement('div');
  let left = 10;
  element.getBoundingClientRect = () => ({ left, top: 10, width: 20, height: 20, right: left + 20, bottom: 30, x: left, y: 10 }) as DOMRect;
  /** Deliver an entry to the first frame built, as one queued for it would arrive. */
  const moveAndDeliver = () => {
    left += 5;
    callbacks[0]!([{ intersectionRatio: 0.5, boundingClientRect: element.getBoundingClientRect(), isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  };
  /** Deliver the frame's first report, the box where it was, partly showing. */
  const deliverInPlace = (ratio: number) => {
    callbacks[0]!([{ intersectionRatio: ratio, boundingClientRect: element.getBoundingClientRect(), isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  };
  /** Move the element, with nothing told yet. */
  const move = (dx: number) => { left += dx; };
  /** Deliver to the `i`th observer built an entry measured at `x`, as one computed before a move arrives after it. */
  const deliver = (i: number, ratio: number, x = left) => {
    const box = { left: x, top: 10, width: 20, height: 20, right: x + 20, bottom: 30, x, y: 10 } as DOMRect;
    callbacks[i]!([{ intersectionRatio: ratio, boundingClientRect: box, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  };
  return { live, element, moveAndDeliver, deliverInPlace, move, deliver, callbacks, built };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('watchElementMove after stopping', () => {
  it('ignores an entry queued before the stop, and builds no observer for it', () => {
    const { live, element, moveAndDeliver } = observers();
    const onMove = vi.fn();
    const stop = watchElementMove(element, onMove);
    stop();
    // The spec delivers entries queued before `disconnect()`.
    moveAndDeliver();
    expect(onMove).not.toHaveBeenCalled();
    expect(live.size).toBe(0);
  });

  it('builds no observer from a queued entry that reports no move', () => {
    const { live, element, deliverInPlace } = observers();
    const onMove = vi.fn();
    const stop = watchElementMove(element, onMove);
    stop();
    deliverInPlace(0.5);
    expect(live.size).toBe(0);
  });

  it('stays stopped when the stop comes from inside its own report', () => {
    const { live, element, moveAndDeliver } = observers();
    let stop = (): void => {};
    stop = watchElementMove(element, () => stop());
    moveAndDeliver();
    expect(live.size).toBe(0);
  });
});

describe('watchElementMove roots', () => {
  it('frames an unclipped element against its own document, not the implicit root', () => {
    const roots: unknown[] = [];
    vi.stubGlobal('IntersectionObserver', class {
      constructor(_cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) { roots.push(opts?.root); }
      observe() {}
      disconnect() {}
    });
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const other = document.implementation.createHTMLDocument('frame');
    const element = other.body.appendChild(other.createElement('div'));
    element.getBoundingClientRect = () => ({ left: 10, top: 10, width: 20, height: 20, right: 30, bottom: 30, x: 10, y: 10 }) as DOMRect;
    const stop = watchElementMove(element, () => {});
    expect(roots).toEqual([other]);
    stop();
  });
});

describe('watchElementMove clip roots', () => {
  const rootsFor = (build: (container: HTMLElement) => HTMLElement): unknown[] => {
    const roots: unknown[] = [];
    vi.stubGlobal('IntersectionObserver', class {
      constructor(_cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) { roots.push(opts?.root); }
      observe() {}
      disconnect() {}
    });
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const container = document.body.appendChild(document.createElement('div'));
    const element = build(container);
    element.getBoundingClientRect = () => ({ left: 10, top: 10, width: 20, height: 20, right: 30, bottom: 30, x: 10, y: 10 }) as DOMRect;
    const stop = watchElementMove(element, () => {});
    stop();
    container.remove();
    return roots;
  };

  it.each([['transform', 'translateZ(0)'], ['translate', '10px'], ['content-visibility', 'auto']])('frames a fixed box in an ancestor that clips it, its containing block by %s', (name, value) => {
    let clip: HTMLElement | null = null;
    const roots = rootsFor((container) => {
      clip = container.appendChild(document.createElement('div'));
      clip.style.overflow = 'hidden';
      clip.style.setProperty(name, value);
      const child = clip.appendChild(document.createElement('div'));
      child.style.position = 'fixed';
      return child;
    });
    expect(roots).toContain(clip);
  });

  it('frames an absolute box in a transformed static ancestor that clips it', () => {
    let clip: HTMLElement | null = null;
    const roots = rootsFor((container) => {
      clip = container.appendChild(document.createElement('div'));
      clip.style.overflow = 'hidden';
      clip.style.transform = 'translateZ(0)';
      const child = clip.appendChild(document.createElement('div'));
      child.style.position = 'absolute';
      return child;
    });
    expect(roots).toContain(clip);
  });

  it('still frames a fixed box with no such ancestor against the document', () => {
    const roots = rootsFor((container) => {
      const clip = container.appendChild(document.createElement('div'));
      clip.style.overflow = 'hidden';
      const child = clip.appendChild(document.createElement('div'));
      child.style.position = 'fixed';
      return child;
    });
    expect(roots).toEqual([document]);
  });
});

describe('watchElementMove and a move landing while a frame is rebuilt', () => {
  it('reports a move made after a partly shown first report was measured, before it arrived', () => {
    const { element, move, deliver, callbacks, built, live } = observers();
    const onMove = vi.fn();
    const stop = watchElementMove(element, onMove);
    // The first frame's report was measured at x = 10; the element moves before it is delivered.
    move(5);
    deliver(0, 0.5, 10);
    // Each frame built since then reports first, from where the element now is, unless it was taken down before
    // anything was measured for it.
    for (let i = 1; i < Math.min(callbacks.length, 20) && onMove.mock.calls.length === 0; i++) {
      if (live.has(built[i]!)) deliver(i, 0.6 + i / 100);
    }
    expect(onMove).toHaveBeenCalled();
    stop();
  });
});

describe('watchElementMove and a retired observer', () => {
  it('ignores a report queued on an observer a reframe has retired', () => {
    const { element, move, deliver, deliverInPlace, built, live } = observers();
    const onMove = vi.fn();
    const stop = watchElementMove(element, onMove);
    // Partly shown: the frame is rebuilt at that ratio (observer 1) beside the shown-ratio watch (observer 2).
    deliverInPlace(0.5);
    expect(built).toHaveLength(3);
    move(3);
    deliver(1, 0.4);
    expect(onMove).toHaveBeenCalledTimes(1);
    const rearmed = built.length;
    // Queued on the shown-ratio watch before the reframe disconnected it.
    deliver(2, 0.4);
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(built).toHaveLength(rearmed);
    expect(live.has(built[rearmed - 1]!)).toBe(true);
    stop();
  });
});

describe('watchElementMove on a box with no area', () => {
  /** An element measured as `size` square, with observers that never report: a transform resizes no layout box. */
  function scaled() {
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const element = document.createElement('div');
    let size = 0;
    element.getBoundingClientRect = () => ({ left: 10, top: 10, width: size, height: size, right: 10 + size, bottom: 10 + size, x: 10, y: 10 }) as DOMRect;
    return { element, grow: () => { size = 20; } };
  }

  it('arms once a transform gives it an area, when its transition ends', () => {
    const { element, grow } = scaled();
    const onMove = vi.fn();
    const stop = watchElementMove(element, onMove);
    grow();
    element.dispatchEvent(new Event('transitionend'));
    expect(onMove).toHaveBeenCalledTimes(1);
    stop();
  });

  it('arms once a transform gives it an area with no event to say so, on its next look', () => {
    vi.useFakeTimers();
    try {
      const { element, grow } = scaled();
      const onMove = vi.fn();
      const stop = watchElementMove(element, onMove);
      vi.advanceTimersByTime(1000);
      expect(onMove).not.toHaveBeenCalled();
      grow();
      vi.advanceTimersByTime(1000);
      expect(onMove).toHaveBeenCalledTimes(1);
      stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('measures nothing while its document is hidden, and arms once it shows', () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    try {
      const { element, grow } = scaled();
      const onMove = vi.fn();
      const stop = watchElementMove(element, onMove);
      const measure = vi.spyOn(element, 'getBoundingClientRect');
      grow();
      vi.advanceTimersByTime(5000);
      expect(measure).not.toHaveBeenCalled();
      visibility.mockReturnValue('visible');
      vi.advanceTimersByTime(1000);
      expect(onMove).toHaveBeenCalledTimes(1);
      stop();
    } finally {
      visibility.mockRestore();
      vi.useRealTimers();
    }
  });
});
