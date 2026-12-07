/**
 * How a canvas stack measures itself: its layout box on each axis, inside its border, at the density of the window
 * it is in, and every size it reaches reported.
 */

import { render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CanvasStack } from './CanvasStack';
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
      observe() {
        this.fn([entry as ResizeObserverEntry], this as unknown as ResizeObserver);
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
});
