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

  it('draws a brush ring too small to round to a pixel at one, not at the default 24', () => {
    const r = resolveCursor(brushRing(0));
    expect(r.kind === 'css' && r.css).toMatch(/width%3D%221%22/);
  });
});
