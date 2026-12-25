import { describe, expect, it } from 'vitest';
import { brushRing } from './brushRing';
import { GLYPHS } from './glyphs';
import { resolveCursor } from './resolve';

describe('brushRing', () => {
  it("sizes the glyph so its ring, not its box, is `radius` px", () => {
    const spec = brushRing(40);
    if (typeof spec === 'string') throw new Error('expected a glyph spec');
    const ring = GLYPHS.brush.radius!;
    expect((spec.size! / GLYPHS.brush.box) * ring).toBeCloseTo(40, 9);
  });

  it('keeps the radius asked for unrounded, so the painted tier draws it exactly', () => {
    const spec = brushRing(60);
    if (typeof spec === 'string') throw new Error('expected a glyph spec');
    expect(spec.size).not.toBe(Math.round(spec.size!));
    const painted = resolveCursor(spec);
    expect(painted).toMatchObject({ kind: 'painted', size: spec.size });
    expect((spec.size! / GLYPHS.brush.box) * GLYPHS.brush.radius!).toBeCloseTo(60, 9);
  });

  it('measures a world radius in world units, so it paints and follows the zoom', () => {
    expect(brushRing(12, 'world')).toEqual({ glyph: 'brush', worldRadius: 12, fallback: 'crosshair' });
    expect(resolveCursor(brushRing(12, 'world'))).toMatchObject({ kind: 'painted', worldRadius: 12 });
  });

  it('draws a zero world radius as the one-pixel ring a zero px radius is, not at the default size', () => {
    expect(brushRing(0, 'world')).toEqual(brushRing(0, 'px'));
    expect(resolveCursor(brushRing(0, 'world'))).toEqual(resolveCursor(brushRing(0, 'px')));
  });
});
