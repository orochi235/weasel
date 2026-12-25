/**
 * How a canvas stack measures itself: its layout box on each axis, inside its border, at the density of the window
 * it is in, and every size it reaches reported.
 */

import { act, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CanvasStack } from './CanvasStack';
import { Stage } from './Stage';
import type { CanvasLayerDescriptor } from './useLayerScheduler';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const LAYERS: CanvasLayerDescriptor[] = [{ id: 'a', visible: true, render: () => {} }];

function clientRect(width: number, height: number): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, width, height),
  );
}

/** An observer that reports `entry` once, on `observe`, and keeps the callback for `report`. */
function stubObserver(entry: Partial<ResizeObserverEntry>) {
  const callbacks: ResizeObserverCallback[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly fn: ResizeObserverCallback) {
        callbacks.push(fn);
      }
      observe(target: Element) {
        this.fn([{ target, ...entry } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      disconnect() {}
    },
  );
  return {
    report: (next: Partial<ResizeObserverEntry>) => {
      for (const fn of callbacks) fn([next as ResizeObserverEntry], {} as ResizeObserver);
    },
  };
}

function stack(extra: Partial<Parameters<typeof CanvasStack>[0]> = {}) {
  return render(
    <CanvasStack
      layers={LAYERS}
      view={{ zoom: 1, pan: { x: 0, y: 0 } }}
      onViewChange={() => {}}
      {...extra}
    />,
  );
}

describe('<CanvasStack> measurement', () => {
  it('keeps its layout height under an ancestor that scales only vertically', () => {
    clientRect(300, 400);
    stubObserver({ contentRect: new DOMRect(0, 0, 300, 200) });
    vi.stubGlobal('devicePixelRatio', 1);
    const canvas = stack().container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['300px', '200px']);
    expect([canvas?.width, canvas?.height]).toEqual([600, 400]);
  });

  it('reads a border as neither size nor scale, and maps input from inside it', () => {
    // A 300 × 200 content box inside a 2px border, unscaled.
    clientRect(304, 204);
    const el = HTMLElement.prototype as unknown as Record<string, unknown>;
    const dims: Record<string, number> = {
      offsetWidth: 304,
      offsetHeight: 204,
      clientWidth: 300,
      clientHeight: 200,
      clientLeft: 2,
      clientTop: 2,
    };
    for (const [name, value] of Object.entries(dims)) {
      vi.spyOn(el as unknown as HTMLElement, name as 'offsetWidth', 'get').mockReturnValue(value);
    }
    stubObserver({
      contentRect: new DOMRect(0, 0, 300, 200),
      borderBoxSize: [{ inlineSize: 304, blockSize: 204 }],
    });
    vi.stubGlobal('devicePixelRatio', 1);
    const onHitTest = vi.fn();
    const { container } = stack({ onHitTest });
    const canvas = container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['300px', '200px']);
    expect([canvas?.width, canvas?.height]).toEqual([300, 200]);
    const host = container.querySelector('.lk-canvas-stack') as HTMLElement;
    fireEvent.pointerDown(host, { button: 0, pointerId: 1, clientX: 52, clientY: 52 });
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 52, clientY: 52 });
    expect(onHitTest).toHaveBeenCalledWith({ x: 50, y: 50 });
  });

  it('watches the density of the window it is in, not the one that rendered it', () => {
    const iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    const win = iframe.contentWindow as Window & typeof globalThis;
    let dpr = 1;
    Object.defineProperty(win, 'devicePixelRatio', { get: () => dpr, configurable: true });
    const listeners = new Set<() => void>();
    Object.defineProperty(win, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        media: query,
        matches: true,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      }),
    });
    vi.spyOn(win.Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 200, 100) as unknown as DOMRect,
    );
    const host = win.document.createElement('div');
    win.document.body.appendChild(host);
    const { container, unmount } = render(
      <CanvasStack
        layers={LAYERS}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
      />,
      { container: host },
    );
    const canvas = container.querySelector('canvas');
    expect(canvas?.width).toBe(200);
    dpr = 2;
    act(() => {
      for (const fn of [...listeners]) fn();
    });
    expect(canvas?.width).toBe(400);
    unmount();
    iframe.remove();
  });

  it('reports a collapse to zero by zero once it has reported a size', () => {
    clientRect(300, 200);
    const observer = stubObserver({ contentRect: new DOMRect(0, 0, 300, 200) });
    const onResize = vi.fn();
    stack({ onResize });
    expect(onResize).toHaveBeenLastCalledWith({ width: 300, height: 200 });
    clientRect(0, 0);
    act(() => observer.report({ contentRect: new DOMRect(0, 0, 0, 0) }));
    expect(onResize).toHaveBeenLastCalledWith({ width: 0, height: 0 });
  });

  it('redraws sharp when the stage it sits in zooms', () => {
    let shown = 1;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, 300 * shown, 200 * shown),
    );
    stubObserver({ contentRect: new DOMRect(0, 0, 300, 200) });
    vi.stubGlobal('devicePixelRatio', 1);
    let zoomTo: (zoom: number) => void = () => {};
    function Host() {
      const [zoom, setZoom] = useState(1);
      zoomTo = setZoom;
      return (
        <Stage
          size={{ width: 300, height: 200 }}
          view={{ zoom, pan: { x: 0, y: 0 } }}
          onViewChange={() => {}}
        >
          <CanvasStack
            layers={LAYERS}
            view={{ zoom: 1, pan: { x: 0, y: 0 } }}
            onViewChange={() => {}}
          />
        </Stage>
      );
    }
    const canvas = render(<Host />).container.querySelector('canvas');
    expect(canvas?.width).toBe(300);
    shown = 2;
    act(() => zoomTo(2));
    expect(canvas?.width).toBe(600);
  });
});
