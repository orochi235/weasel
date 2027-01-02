import { describe, expect, it } from 'vitest';
import { fitSize, fitZoom } from './fitSize';
import { DEFAULT_MAX_ZOOM, DEFAULT_MIN_ZOOM } from './zoomBounds';

const free = { min: 0, max: Infinity };

describe('fitZoom', () => {
  it('returns the smaller of width and height ratios', () => {
    // wide viewport, square content -> height is the constraint
    expect(fitZoom(400, 100, 10, 10, free)).toBe(10);
    // tall viewport, square content -> width is the constraint
    expect(fitZoom(100, 400, 10, 10, free)).toBe(10);
  });

  it('respects clamp.max', () => {
    expect(fitZoom(1000, 1000, 10, 10, { max: 50 })).toBe(50);
  });

  it('respects clamp.min', () => {
    expect(fitZoom(10, 10, 100, 100, { min: 0.5 })).toBe(0.5);
  });

  it('fits along the one axis content has', () => {
    expect(fitZoom(400, 100, 0, 10, free)).toBe(10);
    expect(fitZoom(400, 100, 10, 0, free)).toBe(40);
  });

  it('reports nothing to fit for content with no extent', () => {
    expect(fitZoom(400, 100, 0, 0)).toBeNull();
    expect(fitZoom(400, 100, -1, -1)).toBeNull();
    expect(fitSize(400, 100, 0, 0)).toBeNull();
  });

  it('defaults to the kit-wide zoom clamp, as every other zoom path does', () => {
    expect(fitZoom(800, 600, 10, 10)).toBe(DEFAULT_MAX_ZOOM);
    expect(fitZoom(800, 600, 1e6, 1e6)).toBe(DEFAULT_MIN_ZOOM);
    expect(fitSize(800, 600, 10, 10)!.zoom).toBe(DEFAULT_MAX_ZOOM);
    expect(fitZoom(800, 600, 10, 10, { max: 20 })).toBe(20);
  });

  it('returns raw ratio when within clamp range', () => {
    expect(fitZoom(100, 100, 10, 10, { min: 1, max: 100 })).toBe(10);
  });
});

describe('fitSize', () => {
  it('centers content with no padding', () => {
    const r = fitSize(200, 200, 10, 10, 0, free)!;
    expect(r.zoom).toBe(20);
    expect(r.panX).toBe(0);
    expect(r.panY).toBe(0);
  });

  it('centers content within larger viewport', () => {
    // viewport 200x100, content 10x10 -> zoom = min(200/10, 100/10) = 10
    // contentPx = 100x100; panX = (200-100)/2 = 50, panY = 0
    const r = fitSize(200, 100, 10, 10, 0, free)!;
    expect(r.zoom).toBe(10);
    expect(r.panX).toBe(50);
    expect(r.panY).toBe(0);
  });

  it('subtracts padding from each side when computing zoom', () => {
    // 200x200 viewport with 10px padding -> avail 180x180; content 10x10 -> zoom 18
    // contentPx 180; pan = (200-180)/2 = 10
    const r = fitSize(200, 200, 10, 10, 10, free)!;
    expect(r.zoom).toBe(18);
    expect(r.panX).toBe(10);
    expect(r.panY).toBe(10);
  });

  it('clamps avail dimensions to >= 1 when padding exceeds viewport', () => {
    const r = fitSize(10, 10, 10, 10, 100)!;
    // avail = max(1, 10-200) = 1 -> zoom = 1/10 = 0.1
    expect(r.zoom).toBeCloseTo(0.1, 5);
  });

  it('honors clamp on returned zoom', () => {
    const r = fitSize(1000, 1000, 10, 10, 0, { max: 5 })!;
    expect(r.zoom).toBe(5);
    // contentPx = 50, pan = (1000-50)/2 = 475
    expect(r.panX).toBe(475);
    expect(r.panY).toBe(475);
  });

  it.each([[0, 100], [100, 0], [-10, 100]])(
    'refuses a %s x %s viewport, which has no area to fit into',
    (w, h) => {
      expect(() => fitSize(w, h, 10, 10)).toThrow(RangeError);
      expect(() => fitZoom(w, h, 10, 10)).toThrow(RangeError);
    },
  );

  it.each([0, -0.5, 1.5])('refuses a fill of %s, outside (0, 1]', (fill) => {
    expect(() => fitSize(200, 200, 10, 10, 0, free, fill)).toThrow(RangeError);
  });
});

it('fits within a subpixel viewport', () => {
  expect(fitSize(0.5, 0.5, 1, 1, 16)).toEqual({ zoom: 0.5, panX: 0, panY: 0 });
});
