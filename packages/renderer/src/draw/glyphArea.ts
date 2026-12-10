import { glyphNeedsArea, GLYPH_AREA_MARGIN, type GlyphPxPerUv } from '@weasel-js/font';
import type { GlMat3 } from '@weasel-js/geom';
import { glyphUvAxes, screenUvAxes } from '../glyphCorners';

/** Relative difference under which two glyph quads' texture scales count as one size. */
const SAME_SCALE = 1e-4;

const near = (a: number, b: number): boolean => Math.abs(a - b) <= SAME_SCALE * Math.max(Math.abs(a), Math.abs(b));

/** Whether two `glyphUvAxes` readings are one mapping, as far as area coverage can tell. */
export function sameUvAxes(a: GlyphPxPerUv, b: GlyphPxPerUv): boolean {
  return near(a[0], b[0]) && near(a[1], b[1]) && near(a[2], b[2]) && near(a[3], b[3]);
}

/** Whether the glyph quads at `a` and `b` in `quads` map texture to layer alike: one turn and one scale. */
export function sameUvMapping(quads: ArrayLike<number>, a: number, b: number): boolean {
  return quads[a + 10] === quads[b + 10]
    && near((quads[a + 2] - quads[a]) * (quads[b + 6] - quads[b + 4]), (quads[b + 2] - quads[b]) * (quads[a + 6] - quads[a + 4]))
    && near((quads[a + 3] - quads[a + 1]) * (quads[b + 7] - quads[b + 5]), (quads[b + 3] - quads[b + 1]) * (quads[a + 7] - quads[a + 5]));
}

/**
 * How far each glyph quad of a group grows for area coverage, in screen units:
 * 0 unless the glyph is small enough on screen to need it. Asked quad by quad,
 * since a group merges runs of one face and paint whatever their sizes; a quad
 * mapped as the last one asked reuses its answer. Device pixels decide it, not
 * CSS ones.
 */
export class QuadGrowth {
  private quads: ArrayLike<number> = [];
  private m: GlMat3 = new Float64Array(9);
  private dpr = 1;
  private tanItalic = 0;
  private fieldScale: readonly [number, number] = [1, 1];
  private last = -1;
  private grow = 0;

  /** Start on `quads`, drawn through `m` at `dpr` device pixels a CSS one. */
  begin(
    quads: ArrayLike<number>, m: GlMat3, dpr: number, tanItalic: number, fieldScale: readonly [number, number],
  ): this {
    this.quads = quads; this.m = m; this.dpr = dpr; this.tanItalic = tanItalic; this.fieldScale = fieldScale;
    this.last = -1;
    return this;
  }

  /** The growth of the quad at `at`. */
  at(at: number): number {
    if (this.last >= 0 && sameUvMapping(this.quads, at, this.last)) return this.grow;
    this.last = at;
    const pxPerUv = screenUvAxes(this.m, this.dpr, glyphUvAxes(this.quads, at, this.tanItalic));
    this.grow = glyphNeedsArea(this.fieldScale, pxPerUv) ? GLYPH_AREA_MARGIN / this.dpr : 0;
    return this.grow;
  }
}
