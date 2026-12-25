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

/** Layout's own sizes for every element: `offset*` its border box in whole px, `client*` its padding box. */
function layoutSizes(dims: Record<string, number>, proto: object = HTMLElement.prototype): void {
  for (const [name, value] of Object.entries(dims)) {
    vi.spyOn(proto as HTMLElement, name as 'offsetWidth', 'get').mockReturnValue(value);
  }
}

/** Computed style values, by their CSS names, for elements matching `selector`. */
function computedStyle(
  selector: string,
  values: Record<string, string>,
  win: Window = window,
): void {
  const real = win.getComputedStyle.bind(win);
  vi.spyOn(win, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const style = real(el, pseudo);
    if (!el.matches(selector)) return style;
    return new Proxy(style, {
      get(target, prop) {
        if (prop === 'getPropertyValue') {
          return (name: string) => values[name] ?? target.getPropertyValue(name);
        }
        if (typeof prop === 'string') {
          const name = prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
          if (name in values) return values[name];
        }
        const value = Reflect.get(target, prop, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  });
}

const border = (w: string) => ({
  'border-left-width': w,
  'border-right-width': w,
  'border-top-width': w,
  'border-bottom-width': w,
});

function clientRect(width: number, height: number): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, width, height),
  );
}

/** An observer that reports `entry` once, on `observe`, and keeps the callback for `report`. */
function stubObserver(entry: Partial<ResizeObserverEntry>) {
  const watched: { fn: ResizeObserverCallback; target: Element }[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly fn: ResizeObserverCallback) {}
      observe(target: Element) {
        watched.push({ fn: this.fn, target });
        this.fn([{ target, ...entry } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      disconnect() {}
    },
  );
  return {
    report: (next: Partial<ResizeObserverEntry>) => {
      for (const { fn, target } of watched)
        fn([{ target, ...next } as ResizeObserverEntry], {} as ResizeObserver);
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
    layoutSizes({ offsetWidth: 300, offsetHeight: 200 });
    stubObserver({ contentRect: new DOMRect(0, 0, 300, 200) });
    vi.stubGlobal('devicePixelRatio', 1);
    const canvas = stack().container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['300px', '200px']);
    expect([canvas?.width, canvas?.height]).toEqual([600, 400]);
  });

  it('reads a border as neither size nor scale, and maps input from inside it', () => {
    // A 300 × 200 content box inside a 2px border, unscaled.
    clientRect(304, 204);
    layoutSizes({
      offsetWidth: 304,
      offsetHeight: 204,
      clientWidth: 300,
      clientHeight: 200,
      clientLeft: 2,
      clientTop: 2,
    });
    computedStyle('.lk-canvas-stack', border('2px'));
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
    layoutSizes({ offsetWidth: 300, offsetHeight: 200 });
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

  it("maps a vertical writing mode's inline and block sizes onto the page's axes", () => {
    clientRect(600, 400);
    layoutSizes({ offsetWidth: 600, offsetHeight: 400 });
    computedStyle('.lk-canvas-stack', { 'writing-mode': 'vertical-rl' });
    stubObserver({
      contentRect: new DOMRect(0, 0, 600, 400),
      borderBoxSize: [{ inlineSize: 400, blockSize: 600 }],
    });
    vi.stubGlobal('devicePixelRatio', 1);
    const onResize = vi.fn();
    const canvas = stack({ onResize }).container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['600px', '400px']);
    expect([canvas?.width, canvas?.height]).toEqual([600, 400]);
    expect(onResize).toHaveBeenLastCalledWith({ width: 600, height: 400 });
  });

  it('fills its padding box from layout when the observer reports no border box', () => {
    // 300 × 200 with a 2px border and 8px padding: the padding box is 296 × 196, the content box 280 × 180.
    clientRect(300, 200);
    layoutSizes({ offsetWidth: 300, offsetHeight: 200, clientWidth: 296, clientHeight: 196 });
    computedStyle('.lk-canvas-stack', border('2px'));
    stubObserver({ contentRect: new DOMRect(0, 0, 280, 180) });
    vi.stubGlobal('devicePixelRatio', 1);
    const canvas = stack().container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['296px', '196px']);
    expect([canvas?.width, canvas?.height]).toEqual([296, 196]);
  });

  it('starts inside a fractional border, and maps input from there', () => {
    clientRect(303, 203);
    layoutSizes({ offsetWidth: 303, offsetHeight: 203, clientWidth: 300, clientHeight: 200 });
    computedStyle('.lk-canvas-stack', border('1.5px'));
    stubObserver({
      contentRect: new DOMRect(0, 0, 300, 200),
      borderBoxSize: [{ inlineSize: 303, blockSize: 203 }],
    });
    vi.stubGlobal('devicePixelRatio', 2);
    const onHitTest = vi.fn();
    const { container } = stack({ onHitTest });
    const canvas = container.querySelector('canvas');
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['300px', '200px']);
    const host = container.querySelector('.lk-canvas-stack') as HTMLElement;
    fireEvent.pointerDown(host, { button: 0, pointerId: 1, clientX: 51.5, clientY: 51.5 });
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 51.5, clientY: 51.5 });
    expect(onHitTest).toHaveBeenCalledWith({ x: 50, y: 50 });
  });

  it('backs a stack its frame stretches one way and its page the other at the scale either shows, not both', () => {
    const iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    // The page shows the frame twice as wide as it lays it out.
    Object.defineProperty(iframe, 'offsetWidth', { value: 200, configurable: true });
    Object.defineProperty(iframe, 'offsetHeight', { value: 100, configurable: true });
    iframe.getBoundingClientRect = () => new DOMRect(0, 0, 400, 100);
    const win = iframe.contentWindow as Window & typeof globalThis;
    Object.defineProperty(win, 'devicePixelRatio', { value: 1, configurable: true });
    // Inside it, an ancestor shows the stack twice as tall as it lays it out.
    vi.spyOn(win.Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 100, 100) as unknown as DOMRect,
    );
    layoutSizes({ offsetWidth: 100, offsetHeight: 50 }, win.HTMLElement.prototype);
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
    expect([canvas?.style.width, canvas?.style.height]).toEqual(['100px', '50px']);
    // Shown 2× on each axis, so 2 backing px per CSS px, not 4.
    expect([canvas?.width, canvas?.height]).toEqual([200, 100]);
    unmount();
    iframe.remove();
  });
});
