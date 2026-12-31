import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { useRef } from 'react';
import { useSurfaceSize, type SurfaceSizeProps } from './useSurfaceSize';

afterEach(() => { cleanup(); });

function Host(props: SurfaceSizeProps) {
  const element = useRef<HTMLDivElement>(null);
  useSurfaceSize(props, element);
  return <div ref={element} />;
}

describe('useSurfaceSize', () => {
  it('reports an explicit size of 0, and the size it is restored to', () => {
    const onResize = vi.fn();
    const { rerender } = render(<Host width={100} height={80} onResize={onResize} />);
    rerender(<Host width={0} height={80} onResize={onResize} />);
    rerender(<Host width={100} height={80} onResize={onResize} />);
    expect(onResize.mock.calls.map(([size]) => size)).toEqual([
      { width: 100, height: 80 }, { width: 0, height: 80 }, { width: 100, height: 80 },
    ]);
  });

  describe('a filling axis', () => {
    let rect = { width: 400, height: 300 };
    const observers = new Set<() => void>();
    beforeEach(() => {
      rect = { width: 400, height: 300 };
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
        ({ left: 0, top: 0, x: 0, y: 0, right: rect.width, bottom: rect.height, ...rect, toJSON: () => ({}) }) as DOMRect);
      vi.stubGlobal('ResizeObserver', class {
        private readonly fire: () => void;
        constructor(cb: () => void) { this.fire = () => cb(); }
        observe() { observers.add(this.fire); }
        disconnect() { observers.delete(this.fire); }
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      observers.clear();
    });
    const resize = (to: { width: number; height: number }) => act(() => {
      rect = to;
      for (const fire of [...observers]) fire();
    });

    it('reports a collapse to 0 and the size it reopens at', () => {
      const onResize = vi.fn();
      render(<Host onResize={onResize} />);
      resize({ width: 0, height: 300 });
      resize({ width: 400, height: 300 });
      expect(onResize.mock.calls.map(([size]) => size)).toEqual([
        { width: 400, height: 300 }, { width: 0, height: 300 }, { width: 400, height: 300 },
      ]);
    });

    it('reports a filled axis collapsing beside an explicit one', () => {
      const onResize = vi.fn();
      render(<Host height={50} onResize={onResize} />);
      resize({ width: 0, height: 300 });
      resize({ width: 250, height: 300 });
      expect(onResize.mock.calls.map(([size]) => size)).toEqual([
        { width: 400, height: 50 }, { width: 0, height: 50 }, { width: 250, height: 50 },
      ]);
    });

    it('reports a measured 0 at mount, and nothing while the element is swapped out', () => {
      rect = { width: 0, height: 0 };
      const onResize = vi.fn();
      function Swap({ shown }: { shown: boolean }) {
        const element = useRef<HTMLDivElement>(null);
        useSurfaceSize({ onResize }, element);
        return shown ? <div ref={element} /> : <span />;
      }
      const { rerender } = render(<Swap shown />);
      expect(onResize.mock.calls.map(([size]) => size)).toEqual([{ width: 0, height: 0 }]);
      rerender(<Swap shown={false} />);
      expect(onResize).toHaveBeenCalledTimes(1);
      rect = { width: 120, height: 90 };
      rerender(<Swap shown />);
      expect(onResize.mock.calls.map(([size]) => size)).toEqual([{ width: 0, height: 0 }, { width: 120, height: 90 }]);
    });
  });
});
