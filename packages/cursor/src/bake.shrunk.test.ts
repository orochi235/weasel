import { describe, expect, it } from 'vitest';
import { bakeCursor } from './bake';
import { brushRing } from './brushRing';
import { cursorGlyph } from './registry';
import { resolveCursor } from './resolve';

describe('cursor baking, shrunk', () => {
  it('bakes a size of 0 at the default, as a spec of that size resolves, not as an empty image', () => {
    expect(bakeCursor(cursorGlyph('pencil'), { size: 0, angle: 0 })).toBe(bakeCursor(cursorGlyph('pencil')));
    expect(bakeCursor(cursorGlyph('pencil'), { size: -3 })).toBe(bakeCursor(cursorGlyph('pencil')));
  });

  it('holds the hotspot inside an image under a pixel, where rounding carried it to 1', () => {
    expect(bakeCursor(cursorGlyph('pencil'), { size: 0.6315789473684211, angle: 0 })).toMatch(/"\) 0 0, default$/);
  });

  it('writes a finite line width at the smallest size there is', () => {
    const svg = decodeURIComponent(bakeCursor(cursorGlyph('brush'), { size: Number.MIN_VALUE }));
    const widths = [...svg.matchAll(/stroke-width="([^"]*)"/g)].map((m) => Number(m[1]));
    expect(widths.length).toBeGreaterThan(0);
    // Wide enough to cover the box, as the width held at chrome weight does.
    for (const w of widths) expect(w > 2 * Math.SQRT2 * 24 && w < 1e6).toBe(true);
  });

  it('draws a brush ring too small to round to a pixel at one before halo padding, not at the default 24', () => {
    const r = resolveCursor(brushRing(0));
    expect(r.kind === 'css' && r.css).toMatch(/width%3D%227%22/);
  });
});
