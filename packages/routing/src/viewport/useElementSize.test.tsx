import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { useRef, type ReactNode } from 'react';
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
