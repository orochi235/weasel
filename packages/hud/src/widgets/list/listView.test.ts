import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { scrollToShow } from './listView';

describe('scrollToShow', () => {
  it('moves no further once applied: applying it twice is applying it once, for any rect and view', async () => {
    await fc.assert(fc.property(
      fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 200 }), fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 200 }),
      (y, height, top, viewH) => {
        const r = { x: 0, y, width: 10, height };
        const once = scrollToShow(r, top, viewH);
        expect(scrollToShow(r, once, viewH)).toBe(once);
      },
    ));
  });

  it('leaves a row taller than the view alone while it covers the view, as CSS `nearest` does', () => {
    const r = { x: 0, y: 0, width: 10, height: 100 };
    expect(scrollToShow(r, 30, 40)).toBe(30);
    // Above the view: its bottom aligns; below it: its top.
    expect(scrollToShow(r, 80, 40)).toBe(60);
    expect(scrollToShow({ ...r, y: 200 }, 0, 40)).toBe(200);
  });

  it('aligns the nearer edge of a row that fits', () => {
    const r = { x: 0, y: 50, width: 10, height: 20 };
    expect(scrollToShow(r, 60, 40)).toBe(50);
    expect(scrollToShow(r, 0, 40)).toBe(30);
    expect(scrollToShow(r, 40, 40)).toBe(40);
  });
});
