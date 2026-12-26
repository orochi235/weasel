import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useElementSize, type ElementSize } from './useElementSize';

const box = { left: 0, top: 0, width: 120, height: 80, right: 120, bottom: 80, x: 0, y: 0, toJSON: () => ({}) };

function Sized({ beforePaint, seen }: { beforePaint: boolean; seen: (s: ElementSize) => void }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const size = useElementSize(ref, { beforePaint });
  seen(size);
  return <div ref={ref} />;
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(box as DOMRect);
});
afterEach(() => vi.restoreAllMocks());

describe('useElementSize', () => {
  it('measures a mounted element before the task that commits it ends, so its first frame paints the size', async () => {
    const actEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const was = actEnv.IS_REACT_ACT_ENVIRONMENT;
    actEnv.IS_REACT_ACT_ENVIRONMENT = false;
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      let inCommitTask = false;
      const sizes: { size: ElementSize; inCommitTask: boolean }[] = [];
      const seen = (size: ElementSize) => {
        if (size.width === 0 && !inCommitTask) { inCommitTask = true; setTimeout(() => { inCommitTask = false; }, 0); }
        sizes.push({ size, inCommitTask });
      };
      root.render(<Sized beforePaint seen={seen} />);
      // Outside act on purpose: act runs effects in the commit's task, hiding the frame between them.
      for (let i = 0; i < 50 && sizes.at(-1)?.size.width !== 120; i++) await new Promise((r) => setTimeout(r, 10));
      expect(sizes.find((s) => s.size.width === 120)?.inCommitTask).toBe(true);
    } finally {
      root.unmount();
      actEnv.IS_REACT_ACT_ENVIRONMENT = was;
    }
  });

  it('keeps the size it holds when an option changes, rather than rendering 0 × 0 until it measures again', () => {
    const sizes: ElementSize[] = [];
    const { rerender } = render(<Sized beforePaint={false} seen={(s) => sizes.push(s)} />);
    expect(sizes.at(-1)).toEqual({ width: 120, height: 80, measured: true });
    sizes.length = 0;
    act(() => rerender(<Sized beforePaint seen={(s) => sizes.push(s)} />));
    expect(sizes.some((x) => x.width === 0)).toBe(false);
  });

  it('reads 0 × 0 when its element goes in the render that changes an option', () => {
    function Gone({ shown, seen }: { shown: boolean; seen: (s: ElementSize) => void }): ReactNode {
      const ref = useRef<HTMLDivElement>(null);
      seen(useElementSize(ref, { beforePaint: !shown }));
      return shown ? <div ref={ref} /> : null;
    }
    const sizes: ElementSize[] = [];
    const { rerender } = render(<Gone shown seen={(s) => sizes.push(s)} />);
    expect(sizes.at(-1)).toEqual({ width: 120, height: 80, measured: true });
    rerender(<Gone shown={false} seen={(s) => sizes.push(s)} />);
    expect(sizes.at(-1)).toEqual({ width: 0, height: 0, measured: false });
  });

  it('says a measured 0 × 0 is measured, apart from the 0 × 0 it reads before it measures', () => {
    let rect = box;
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(() => rect as DOMRect);
    rect = { ...box, width: 0, height: 0, right: 0, bottom: 0 };
    const sizes: ElementSize[] = [];
    render(<Sized beforePaint seen={(s) => sizes.push(s)} />);
    expect(sizes[0]).toEqual({ width: 0, height: 0, measured: false });
    expect(sizes.at(-1)).toEqual({ width: 0, height: 0, measured: true });
  });
});

describe('useElementSize, the element changed by a descendant alone', () => {
  /** Each div measures as wide as its `data-w`, so a swapped element reads apart from the one it replaced. */
  beforeEach(() => {
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
      const w = Number(this.dataset.w ?? 0);
      return { ...box, width: w, right: w } as DOMRect;
    });
  });

  type Shape = 'narrow' | 'wide' | 'none';
  let setShape: (s: Shape) => void = () => {};
  function Child({ target, first }: { target: RefObject<HTMLDivElement | null>; first: Shape }): ReactNode {
    const [shape, set] = useState<Shape>(first);
    setShape = set;
    if (shape === 'none') return null;
    return <div key={shape} ref={target} data-w={shape === 'narrow' ? 200 : 400} />;
  }
  function Owner({ first, seen }: { first: Shape; seen: (s: ElementSize) => void }): ReactNode {
    const ref = useRef<HTMLDivElement>(null);
    seen(useElementSize(ref, { beforePaint: true }));
    return <Child target={ref} first={first} />;
  }

  it.each([
    ['swaps the element', 'narrow', 'wide', { width: 400, height: 80, measured: true }],
    ['mounts it late', 'none', 'wide', { width: 400, height: 80, measured: true }],
    ['removes it', 'narrow', 'none', { width: 0, height: 0, measured: false }],
  ] as const)('follows a child that %s without the owner rendering', async (_, first, next, want) => {
    const sizes: ElementSize[] = [];
    render(<Owner first={first} seen={(s) => sizes.push(s)} />);
    await act(async () => { setShape(next); });
    expect(sizes.at(-1)).toEqual(want);
  });
});
