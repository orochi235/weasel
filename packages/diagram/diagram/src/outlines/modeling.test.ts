import { describe, expect, it } from 'vitest';
import { boundsOfPath, rectsOverlap } from '@weasel-js/geom';
import { contentBox, outlineDetail } from '../outline';

describe('component', () => {
  it.each([
    { x: 0, y: 0, width: 16, height: 60 },
    { x: 10, y: 5, width: 120, height: 10 },
    { x: 0, y: 0, width: 4, height: 4 },
  ])('keeps its glyph inside a small box, %o', (b) => {
    const got = boundsOfPath(outlineDetail('component', b)!);
    expect(got.x).toBeGreaterThanOrEqual(b.x);
    expect(got.y).toBeGreaterThanOrEqual(b.y);
    expect(got.x + got.width).toBeLessThanOrEqual(b.x + b.width);
    expect(got.y + got.height).toBeLessThanOrEqual(b.y + b.height);
  });

  it.each([
    { x: 0, y: 0, width: 80, height: 40 },
    { x: 0, y: 0, width: 60, height: 40 },
    { x: 5, y: 0, width: 20, height: 10 },
  ])('keeps its content clear of the glyph in a narrow box, %o', (b) => {
    const glyph = boundsOfPath(outlineDetail('component', b)!);
    const c = contentBox('component', b);
    expect(c.width).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width).toBeLessThanOrEqual(glyph.x + 1e-9);
  });

  it.each([[55, 70], [28, 100], [29, 60], [40, 60]])('leaves its rows room clear of the glyph in a narrow %ix%i box', (width, height) => {
    const b = { x: 0, y: 0, width, height };
    const c = contentBox('component', b);
    expect(c.width).toBeGreaterThanOrEqual(20);
    expect(c.y + c.height).toBeLessThanOrEqual(height);
    expect(rectsOverlap(c, boundsOfPath(outlineDetail('component', b)!))).toBe(false);
  });

  it('draws its glyph at full size in a roomy box', () => {
    const got = boundsOfPath(outlineDetail('component', { x: 0, y: 0, width: 240, height: 160 })!);
    expect(got.width).toBeCloseTo(17, 5);
    expect(got.height).toBeCloseTo(12, 5);
  });
});
