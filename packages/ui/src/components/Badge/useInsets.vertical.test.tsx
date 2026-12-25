import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, render } from '@testing-library/react';
import { BASES } from './bases';
import { useInsets } from './useInsets';
import type { ShapeInsets } from './types';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const base = BASES.quatrefoil;

function Probe({ vertical, out }: { vertical: boolean; out: (insets: ShapeInsets) => void }) {
  const [el, ref] = useState<HTMLSpanElement | null>(null);
  out(useInsets(base, base.defaults, el));
  return <div><span ref={ref} style={vertical ? { writingMode: 'vertical-rl' } : undefined}>label</span></div>;
}

/** The insets fitted to content laid out 16 px wide and 120 px tall, as the observer reports it in `vertical` or not. */
function fitted(vertical: boolean): ShapeInsets {
  let report: ResizeObserverCallback = () => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: ResizeObserverCallback) { report = cb; }
    observe() {}
    disconnect() {}
  });
  // Drawn at twice its size, so only the observer's reading gives the layout size.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ width: 32, height: 240 }));
  let last: ShapeInsets | undefined;
  const { container, unmount } = render(<Probe vertical={vertical} out={(i) => { last = i; }} />);
  const el = container.querySelector('span')!;
  const borderBoxSize = vertical ? [{ inlineSize: 120, blockSize: 16 }] : [{ inlineSize: 16, blockSize: 120 }];
  act(() => report([{ target: el, borderBoxSize } as unknown as ResizeObserverEntry], {} as ResizeObserver));
  unmount();
  return last!;
}

describe('useInsets in vertical writing', () => {
  it("fits the content by its physical size, which the observer reports in logical axes", () => {
    expect(fitted(true)).toEqual(fitted(false));
  });
});
