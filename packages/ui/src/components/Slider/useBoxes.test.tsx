import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { act } from 'react';
import { useBoxes, type BoxSize } from './useBoxes';

// A box tipped by a transform: its laid-out size is 10 by 20, its bounding rect 18 by 18.
function tipped(el: HTMLElement | null) {
  if (!el) return;
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: 10 });
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 20 });
  el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 18, bottom: 18, width: 18, height: 18, toJSON: () => {} }) as DOMRect;
}

function measured(untransformed: boolean): readonly BoxSize[] {
  let seen: readonly BoxSize[] = [];
  function Probe() {
    const ref = useRef<HTMLDivElement | null>(null);
    seen = useBoxes(() => [ref.current], { untransformed });
    return <div ref={(el) => { tipped(el); ref.current = el; }} />;
  }
  render(<Probe />);
  return seen;
}

describe('useBoxes', () => {
  it('reads the bounding rect by default', () => {
    expect(measured(false)).toEqual([{ width: 18, height: 18 }]);
  });

  it('reads the laid-out size, which a transform leaves alone, when asked for it untransformed', () => {
    expect(measured(true)).toEqual([{ width: 10, height: 20 }]);
  });

  it('reads the laid-out size of an element from another window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const el = frame.contentDocument!.createElement('div');
    frame.contentDocument!.body.append(el);
    tipped(el);
    let seen: readonly BoxSize[] = [];
    function Probe() {
      seen = useBoxes(() => [el], { untransformed: true });
      return null;
    }
    render(<Probe />);
    expect(seen).toEqual([{ width: 10, height: 20 }]);
    frame.remove();
  });

  it('measures again when only a border resizes the box', () => {
    let report = (): void => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly cb: () => void) {}
      observe(_el: Element, options?: ResizeObserverOptions) {
        if (options?.box === 'border-box') report = this.cb;
      }
      disconnect() {}
    });
    try {
      let seen: readonly BoxSize[] = [];
      let el: HTMLDivElement | null = null;
      function Probe() {
        const ref = useRef<HTMLDivElement | null>(null);
        seen = useBoxes(() => [ref.current], { untransformed: true });
        return <div ref={(node) => { tipped(node); el = node; ref.current = node; }} />;
      }
      render(<Probe />);
      Object.defineProperty(el!, 'offsetWidth', { configurable: true, value: 16 });
      act(() => report());
      expect(seen[0]!.width).toBe(16);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('measures an element that replaces another, the count unchanged', () => {
    let seen: readonly BoxSize[] = [];
    let swap = () => {};
    function Probe() {
      const ref = useRef<HTMLElement | null>(null);
      const [second, setSecond] = useState(false);
      swap = () => setSecond(true);
      seen = useBoxes(() => [ref.current], { untransformed: true });
      const sized = (w: number) => (el: HTMLElement | null) => {
        if (el) Object.defineProperty(el, 'offsetWidth', { configurable: true, value: w });
        ref.current = el;
      };
      return second ? <span key="b" ref={sized(30)} /> : <div key="a" ref={sized(10)} />;
    }
    render(<Probe />);
    expect(seen[0]!.width).toBe(10);
    act(() => swap());
    expect(seen[0]!.width).toBe(30);
  });
});
