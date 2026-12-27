/**
 * One face of the dynamic tier: its BmFont-shaped record of the glyphs measured so far, and the requests that measure
 * more and queue their bakes. Which faces the tier keeps, and when, is `dynamicAtlas.ts`'s.
 */

import type { FontStyle } from '../fontStyle';
import type { BmFont, BmFontChar } from '../FontAtlas';
import { PAGE_SIZE } from './dynamicPages';
import { noteRequest, requestBake, retryStarved } from './bakeQueue';
import { BAKE_SIZE, type GlyphRasterizer } from './glyphRasterizer';
import { addSharpSource, sharpBakesOf } from './sharpColor';

/** A face whose glyphs are rasterized on demand into a shared atlas page, rather than shipped as a prebuilt one. */
export interface DynamicFace {
  family: string;
  weight: number;
  style: FontStyle;
  /** BmFont-shaped view consumed by layoutRuns; charMap grows lazily. */
  font: BmFont;
  /** Char record for `cp`, measured on first request: its advance, offsets
   *  and size are valid at once, and its place on an atlas page (`page`, `x`
   *  and `y`, `page` -1 until then) fills in when the bake lands. */
  requestGlyph(cp: number): BmFontChar;
  /**
   * The color glyph the platform draws for the grapheme cluster `text`,
   * measured on first request as `requestGlyph`'s is, or null when it draws
   * none. Its record is marked `color` and its rect is on a color page. It is
   * not in `font.charMap`, which holds one code point each.
   */
  requestCluster(text: string): BmFontChar | null;
  /**
   * The record for glyphs a shaper chose, which `fillText` cannot draw: `d`, em-space path data
   * with y down and its origin at the pen on the baseline, filled and baked as `requestGlyph`'s
   * are. `key` names `d` among this face's shaped glyphs, and `d` is read only on its first
   * request. Null where the platform has no `Path2D` to fill with. Not in `font.charMap`.
   */
  requestShaped(key: string, d: string): BmFontChar | null;
}

export interface Face extends DynamicFace {
  clusters: Map<string, BmFontChar>;
  /** Clusters the platform draws no color glyph for, oldest asked first; at most {@link MAX_MISSED_CLUSTERS}. */
  missedClusters: Set<string>;
  shaped: Map<string, BmFontChar | null>;
  /**
   * Set once the face has left `faces` (`'evicted'` by the cap, `'unregistered'` with its family) while layout may
   * still hold it. Its glyphs were forgotten as it left, and its next request puts it back before measuring, so it
   * never holds a record a later emptying of the pages skips.
   */
  retired: false | 'evicted' | 'unregistered';
  /** Its family was auto-enrolled and lost that enrollment when this, its last face, was retired. */
  lapsedEnrollment: boolean;
}

/** How many clusters with no color glyph a face remembers. A miss takes no atlas room, so emptying the pages never
 *  clears these; past the cap the one asked for longest ago is forgotten, and measured again if asked for. */
export const MAX_MISSED_CLUSTERS = 256;

/**
 * A new face of `family` at `weight` and `style`, measuring through `r`. Each request first asks `isLive` whether the
 * face may keep what it measures (a retired face is brought back there); where not, it measures what it is asked for
 * and keeps nothing.
 */
export function makeFace(
  family: string, weight: number, style: FontStyle, r: GlyphRasterizer, isLive: (face: Face) => boolean,
): Face {
  const font: BmFont = {
    info: { face: family, size: BAKE_SIZE },
    common: { lineHeight: 0, base: 0, scaleW: PAGE_SIZE, scaleH: PAGE_SIZE },
    chars: [],
    kernings: [], // no kerning in v1 (measured-pair kerning is future work)
    charMap: new Map(),
    kerningMap: new Map(),
  };

  /** An unbaked record for a glyph the rasterizer placed at `left`, `top`. */
  const record = (
    id: number, raster: { width: number; height: number; left: number; top: number; advance: number },
  ): BmFontChar => ({
    id, x: 0, y: 0, width: raster.width, height: raster.height,
    xoffset: raster.left,
    yoffset: font.common.base - raster.top,
    xadvance: raster.advance,
    page: -1,
  });
  const clusters = new Map<string, BmFontChar>();
  const missedClusters = new Set<string>();
  const shaped = new Map<string, BmFontChar | null>();

  const live = (): boolean => isLive(face);

  const face: Face = {
    family, weight, style, font, clusters, missedClusters, shaped, retired: false, lapsedEnrollment: false,
    requestGlyph(cp: number): BmFontChar {
      if (!live()) return record(cp, r.rasterize(family, weight, style, cp));
      const cached = font.charMap.get(cp);
      if (cached) {
        noteRequest('field');
        if (cached.page === -1) retryStarved(cached);
        return cached;
      }
      const raster = r.rasterize(family, weight, style, cp);
      const char = record(cp, raster);
      font.charMap.set(cp, char);
      font.chars.push(char);
      requestBake(char, raster);
      return char;
    },
    requestCluster(text: string): BmFontChar | null {
      if (!live()) return null;
      const cached = clusters.get(text);
      if (cached) {
        noteRequest('color');
        if (cached.page === -1) retryStarved(cached);
        return cached;
      }
      if (missedClusters.delete(text)) {
        missedClusters.add(text);
        return null;
      }
      const raster = r.rasterizeColor?.(family, weight, style, text) ?? null;
      if (!raster) {
        if (missedClusters.size >= MAX_MISSED_CLUSTERS) missedClusters.delete(missedClusters.values().next().value!);
        missedClusters.add(text);
        return null;
      }
      const char: BmFontChar = { ...record(text.codePointAt(0)!, raster), color: true };
      clusters.set(text, char);
      requestBake(char, raster);
      addSharpSource(char, font.common.base, (size) => r.rasterizeColor?.(family, weight, style, text, size) ?? null);
      return char;
    },
    requestShaped(key: string, d: string): BmFontChar | null {
      if (!live()) return null;
      const cached = shaped.get(key);
      if (cached !== undefined) {
        if (cached) noteRequest('field');
        if (cached?.page === -1) retryStarved(cached);
        return cached;
      }
      const raster = typeof Path2D === 'undefined' ? null : r.rasterizePath?.(d) ?? null;
      const char = raster && record(0, raster);
      shaped.set(key, char);
      if (char && raster) requestBake(char, raster);
      return char;
    },
  };
  return face;
}

/** Forget every record `face` has handed out, and every cluster it found no color glyph for. */
export function forgetGlyphs(face: Face): void {
  face.font.charMap.clear();
  face.font.chars.length = 0;
  face.clusters.clear();
  face.missedClusters.clear();
  face.shaped.clear();
}

/** Every record `face` has handed out, its sharper color bakes included, into `into`. */
export function collectGlyphs(face: Face, into: Set<BmFontChar>): void {
  for (const char of face.font.chars) into.add(char);
  for (const char of face.shaped.values()) if (char) into.add(char);
  for (const char of face.clusters.values()) {
    into.add(char);
    for (const sharp of sharpBakesOf(char)) into.add(sharp);
  }
}
