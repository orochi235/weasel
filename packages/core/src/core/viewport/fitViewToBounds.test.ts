import { describe, expect, it, vi, afterEach } from 'vitest';
import { fitViewToBounds as fitOrNull } from './fitViewToBounds';

import type { View } from '@weasel-js/geom';

/** These cases all have something to fit. */
const fitViewToBounds = (...args: Parameters<typeof fitOrNull>) => fitOrNull(...args)!;

const CURRENT: View = { x: 999, y: 999, scale: { x: 7, y: 7 } };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fitViewToBounds', () => {
  it('centers a square bounds in a square viewport with no padding', () => {
    // bounds 100x100, viewport 200x200, padding 0 -> scale 2 (200/100)
    // worldCenter = (50, 50); view.x = 50 - 200/(2*2) = 50 - 50 = 0
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBe(2);
    expect(v.scale.y).toBe(2);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
  });

  it('uses the smaller axis ratio (height-constrained)', () => {
    // bounds 10x100 in viewport 200x200 -> scale = min(200/10, 200/100) = 2
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 10, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBe(2);
    expect(v.scale.y).toBe(2);
  });

  it('applies default 16px padding', () => {
    // viewport 200x200, padding 16 -> avail 168x168; bounds 100x100 -> scale 1.68
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
    );
    expect(v.scale.x).toBeCloseTo(1.68, 5);
    expect(v.scale.y).toBeCloseTo(1.68, 5);
  });

  it('caps scale at system max (8) for tiny bounds', () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 1, height: 1 },
      { width: 1000, height: 1000 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBe(8);
    expect(v.scale.y).toBe(8);
  });

  it('respects an explicit maxScale override', () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 1, height: 1 },
      { width: 1000, height: 1000 },
      CURRENT,
      { padding: 0, maxScale: 4 },
    );
    expect(v.scale.x).toBe(4);
    expect(v.scale.y).toBe(4);
  });

  it('clamps scale to system min (0.1) for huge bounds', () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100000, height: 100000 },
      { width: 100, height: 100 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBe(0.1);
    expect(v.scale.y).toBe(0.1);
  });

  it('respects an explicit minScale override', () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100000, height: 100000 },
      { width: 100, height: 100 },
      CURRENT,
      { padding: 0, minScale: 0.5 },
    );
    expect(v.scale.x).toBe(0.5);
    expect(v.scale.y).toBe(0.5);
  });

  it('centers off-origin bounds correctly', () => {
    // bounds at (500, 1000), 100x100; viewport 200x200, padding 0 -> scale 2
    // worldCenter = (550, 1050)
    // view.x = 550 - 200/(2*2) = 550 - 50 = 500
    // view.y = 1050 - 50 = 1000
    const v = fitViewToBounds(
      { x: 500, y: 1000, width: 100, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBe(2);
    expect(v.scale.y).toBe(2);
    expect(v.x).toBe(500);
    expect(v.y).toBe(1000);
    // Sanity-check: world center maps to screen center.
    const screenCx = (550 - v.x) * v.scale.x;
    const screenCy = (1050 - v.y) * v.scale.y;
    expect(screenCx).toBe(100);
    expect(screenCy).toBe(100);
  });

  it('fits into a frame under 1 px at that frame\'s own size', () => {
    const v = fitViewToBounds({ x: 0, y: 0, width: 100, height: 100 }, { width: 0.5, height: 200 }, CURRENT, { padding: 0, minScale: 0 });
    expect(v.scale.x).toBeCloseTo(0.005, 12);
  });

  it('still leaves 1 px of room when padding would use up a small frame', () => {
    const v = fitViewToBounds({ x: 0, y: 0, width: 100, height: 100 }, { width: 10, height: 10 }, CURRENT, { padding: 16, minScale: 0 });
    expect(v.scale.x).toBeCloseTo(0.01, 12);
  });

  it('fits zero-width bounds along the height they have', () => {
    const v = fitViewToBounds({ x: 10, y: 0, width: 0, height: 100 }, { width: 200, height: 200 }, CURRENT, { padding: 0 });
    expect(v.scale.y).toBeCloseTo(2);
    expect((10 - v.x) * v.scale.x).toBeCloseTo(100);
    expect((50 - v.y) * v.scale.y).toBeCloseTo(100);
  });

  it('fits zero-height bounds along the width they have', () => {
    const v = fitViewToBounds({ x: 0, y: 10, width: 100, height: 0 }, { width: 200, height: 200 }, CURRENT, { padding: 0 });
    expect(v.scale.x).toBeCloseTo(2);
    expect((10 - v.y) * v.scale.y).toBeCloseTo(100);
  });

  it('reports nothing to fit for bounds with no extent, without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dims = { width: 200, height: 200 };
    expect(fitOrNull({ x: 5, y: 5, width: 0, height: 0 }, dims, CURRENT)).toBeNull();
    expect(fitOrNull({ x: NaN, y: 5, width: 10, height: 10 }, dims, CURRENT)).toBeNull();
    expect(fitOrNull({ x: 0, y: 0, width: Infinity, height: 10 }, dims, CURRENT)).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('fits a backward rect as the box it spans', () => {
    const dims = { width: 200, height: 200 };
    expect(fitViewToBounds({ x: 5, y: 5, width: -3, height: -4 }, dims, CURRENT))
      .toEqual(fitViewToBounds({ x: 2, y: 1, width: 3, height: 4 }, dims, CURRENT));
    expect(fitViewToBounds({ x: 5, y: 5, width: -3, height: 0 }, dims, CURRENT))
      .toEqual(fitViewToBounds({ x: 2, y: 5, width: 3, height: 0 }, dims, CURRENT));
  });

  it('returns currentView and warns for zero-area viewport', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 100 },
      { width: 0, height: 200 },
      CURRENT,
    );
    expect(v).toBe(CURRENT);
    expect(warn).toHaveBeenCalled();
  });
});

describe('fitViewToBounds — mode', () => {
  it("'fill' picks the larger axis ratio (uniform, overflows one axis)", () => {
    // bounds 10x100 in viewport 200x200 with padding 0:
    //   sx = 200/10 = 20 (would clamp to maxScale 8)
    //   sy = 200/100 = 2
    //   'fill' = max → 8 (clamped); bounds overflow on x axis
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 10, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0, mode: 'fill' },
    );
    expect(v.scale.x).toBe(8);
    expect(v.scale.y).toBe(8);
  });

  it("'stretch' uses per-axis fit (non-uniform, bounds match viewport exactly)", () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 10, height: 100 },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0, mode: 'stretch' },
    );
    expect(v.scale.x).toBe(8); // clamped by maxScale
    expect(v.scale.y).toBe(2);
  });

  it("'stretch' clamps each axis to minScale/maxScale independently", () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 1000, height: 0.01 },
      { width: 100, height: 100 },
      CURRENT,
      { padding: 0, mode: 'stretch', minScale: 0.5, maxScale: 5 },
    );
    expect(v.scale.x).toBe(0.5);  // sx = 0.1, clamped up
    expect(v.scale.y).toBe(5);    // sy = 10000, clamped down
  });

  describe("anchor: 'start'", () => {
    // 100 wide x 1000 tall in a 200x200 viewport, floored at 1: overflows y only.
    const tall = { x: 50, y: 30, width: 100, height: 1000 };
    const opts = { padding: 10, minScale: 1, maxScale: 1 } as const;

    it('shows the top edge, inset by padding, on the axis that overflows', () => {
      const v = fitViewToBounds(tall, { width: 200, height: 200 }, CURRENT, { ...opts, anchor: 'start' });
      expect(v.y).toBe(30 - 10); // world y=30 lands at screen y=10
    });

    it('still centers the axis that fits', () => {
      const v = fitViewToBounds(tall, { width: 200, height: 200 }, CURRENT, { ...opts, anchor: 'start' });
      expect(v.x).toBe(100 - 100); // center 100 at screen 100
    });

    it("'center' (default) shows the middle of the overflowing axis", () => {
      const v = fitViewToBounds(tall, { width: 200, height: 200 }, CURRENT, opts);
      expect(v.y).toBe(530 - 100);
    });
  });
});

describe('fitViewToBounds — zoom', () => {
  const at3: View = { x: 0, y: 0, scale: { x: 3, y: 3 } };
  const small = { x: 0, y: 0, width: 20, height: 20 };
  const big = { x: 0, y: 0, width: 400, height: 400 };

  it("'keep' centers the bounds at the view's own scale", () => {
    const v = fitViewToBounds(small, { width: 200, height: 200 }, at3, { padding: 0, zoom: 'keep' });
    expect(v.scale).toEqual({ x: 3, y: 3 });
    expect(v.x).toBeCloseTo(10 - 100 / 3, 10);
  });

  it("'out' keeps the view's scale where the bounds fit at it, and zooms out where they do not", () => {
    const fits = fitViewToBounds(small, { width: 200, height: 200 }, at3, { padding: 0, zoom: 'out' });
    expect(fits.scale).toEqual({ x: 3, y: 3 });
    const over = fitViewToBounds(big, { width: 200, height: 200 }, at3, { padding: 0, zoom: 'out' });
    expect(over.scale).toEqual({ x: 0.5, y: 0.5 });
  });

  it("'out' keeps both of a view's scales where the bounds fit at them, and fits as 'contain' where they do not", () => {
    const out = (x: number, y: number) => fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 50 }, { width: 200, height: 200 }, { x: 0, y: 0, scale: { x, y } },
      { padding: 0, zoom: 'out' },
    ).scale;
    expect(out(1, 3)).toEqual({ x: 1, y: 3 });
    expect(out(1, -3)).toEqual({ x: 1, y: -3 });
    expect(out(4, 3)).toEqual({ x: 2, y: 2 });
    expect(out(3, 3)).toEqual({ x: 2, y: 2 });
  });
});

describe('fitViewToBounds on a y-up camera', () => {
  it('keeps the flipped axis flipped, and shows the bounds', () => {
    const yUp: View = { x: 0, y: 0, scale: { x: 1, y: -1 } };
    const v = fitViewToBounds({ x: 0, y: 0, width: 100, height: 100 }, { width: 200, height: 200 }, yUp, { padding: 0 });
    expect(v.scale).toEqual({ x: 2, y: -2 });
    // Both corners land on screen: screen = (world - view) * scale.
    const sy = (wy: number) => (wy - v.y) * v.scale.y;
    expect(Math.min(sy(0), sy(100))).toBeCloseTo(0);
    expect(Math.max(sy(0), sy(100))).toBeCloseTo(200);
  });

  it("puts the bounds' on-screen top at the padding under anchor 'start'", () => {
    const yUp: View = { x: 0, y: 0, scale: { x: 1, y: -1 } };
    const v = fitViewToBounds({ x: 0, y: 0, width: 10, height: 1000 }, { width: 100, height: 100 },
      yUp, { padding: 10, minScale: 1, anchor: 'start' });
    expect((1000 - v.y) * v.scale.y).toBeCloseTo(10);
  });
});

describe('fitViewToBounds — framed bounds and degenerate viewports', () => {
  it('fits a rotated box by the extent it is drawn at', () => {
    // A 100×20 box turned a quarter turn about its center, (50, 10), draws 20 wide and 100 tall.
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 20, rotation: Math.PI / 2 },
      { width: 400, height: 200 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.y).toBeCloseTo(2);
    expect(v.x).toBeCloseTo(-50);
    expect(v.y).toBeCloseTo(-40);
  });

  it('fits a transformed box by the extent it is drawn at', () => {
    const v = fitViewToBounds(
      { x: 0, y: 0, width: 100, height: 100, transform: [2, 0, 0, 1] },
      { width: 200, height: 200 },
      CURRENT,
      { padding: 0 },
    );
    expect(v.scale.x).toBeCloseTo(1);
    expect(v.x).toBeCloseTo(-50);
  });

  it('warns about a zero-area viewport once, not on every call', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const b = { x: 0, y: 0, width: 100, height: 100 };
    fitViewToBounds(b, { width: 0, height: 0 }, CURRENT);
    fitViewToBounds(b, { width: 0, height: 0 }, CURRENT);
    expect(warn.mock.calls.filter(([m]) => String(m).includes('fitViewToBounds'))).toHaveLength(1);
  });
});

it('fits within a subpixel viewport', () => {
  const view = fitViewToBounds({ x: 0, y: 0, width: 1, height: 1 }, { width: 0.5, height: 0.5 }, CURRENT);
  expect(view).toEqual({ x: 0, y: 0, scale: { x: 0.5, y: 0.5 } });
});

it.each([1, -1])('anchors the first drawn edge within the viewport at scale %s', (scale) => {
  const view = fitViewToBounds(
    { x: 0, y: 0, width: 20, height: 20 },
    { width: 12, height: 12 },
    { ...CURRENT, scale: { x: scale, y: scale } },
    { padding: 16, minScale: 1, anchor: 'start' },
  );
  const edge = scale > 0 ? 0 : 20;
  expect((edge - view.x) * view.scale.x).toBe(5.5);
  expect((edge - view.y) * view.scale.y).toBe(5.5);
});
