/**
 * Color glyphs baked again larger. A color glyph is a bitmap baked at
 * `BAKE_SIZE`, so it blurs when drawn much bigger than that; this re-rasters
 * it at `BAKE_SIZE × 2^level` onto pages of its own, the way a vector image
 * re-rasterizes in power-of-two steps. One emoji at the largest level takes
 * the room of sixty at the base size, so these pages fill and empty without
 * taking the base bakes with them.
 */

import type { BmFontChar } from '../FontAtlas';
import { noteRequest, onSharpPagesEmptied, requestBake, retryStarved } from './bakeQueue';
import { BAKE_SIZE, PAD, type RasterizedColorGlyph } from './glyphRasterizer';
import { PAGE_SIZE } from './dynamicPages';

/** The largest level baked: `BAKE_SIZE × 2^3`, 384px. */
export const MAX_SHARP_LEVEL = 3;

/** A color glyph baked at `BAKE_SIZE × 2^level`. */
export interface SharperColorGlyph {
  level: number;
  /**
   * Its rect on sharp color page `glyph.page` (`sharpColorPageTextureId`), in
   * that bake's texels. Its `xoffset` and `yoffset` are in the base bake's px,
   * as the base record's are, so both place from the same pen; it covers
   * `width / 2^level` of them.
   */
  glyph: BmFontChar;
}

interface Source {
  raster(size: number): RasterizedColorGlyph | null;
  /** The face's baseline, which the base record's `yoffset` is measured from. */
  base: number;
  /** By level; null where that level can never bake: the platform drew
   *  nothing, or drew more than a page holds. Read only while `generation` is
   *  current. */
  levels: (SharperColorGlyph | null)[];
  generation: number;
}

const sources = new WeakMap<BmFontChar, Source>();
let generation = 0;

onSharpPagesEmptied(() => {
  generation++;
});

/** Let `char`, a base color bake, be baked again larger by `raster`. */
export function addSharpSource(
  char: BmFontChar, base: number, raster: (size: number) => RasterizedColorGlyph | null,
): void {
  sources.set(char, { raster, base, levels: [], generation });
}

export function removeSharpSource(char: BmFontChar): void {
  sources.delete(char);
}

function levelsOf(source: Source): (SharperColorGlyph | null)[] {
  if (source.generation !== generation) {
    source.levels = [];
    source.generation = generation;
  }
  return source.levels;
}

/** The sharper bakes `char` has asked for, baked or waiting. */
export function sharpBakesOf(char: BmFontChar): BmFontChar[] {
  const source = sources.get(char);
  if (!source) return [];
  return levelsOf(source).flatMap((sharp) => (sharp ? [sharp.glyph] : []));
}

/** The bake of `source` at `level`, asked for if it has not been; null where it can never bake. */
function requestLevel(source: Source, level: number): SharperColorGlyph | null {
  const levels = levelsOf(source);
  const known = levels[level];
  if (known !== undefined) {
    if (known) noteRequest('sharp');
    if (known?.glyph.page === -1) retryStarved(known.glyph);
    return known;
  }
  const k = 2 ** level;
  const drawn = source.raster(BAKE_SIZE * k);
  const raster = drawn && drawn.width <= PAGE_SIZE && drawn.height <= PAGE_SIZE ? drawn : null;
  const sharp: SharperColorGlyph | null = raster && {
    level,
    glyph: {
      id: 0, x: 0, y: 0, width: raster.width, height: raster.height,
      xoffset: raster.left / k,
      yoffset: source.base - raster.top / k,
      xadvance: raster.advance / k,
      page: -1,
      color: true,
    },
  };
  levels[level] = sharp;
  if (sharp && raster) requestBake(sharp.glyph, raster, true);
  return sharp;
}

const ready = (sharp: SharperColorGlyph | null | undefined): sharp is SharperColorGlyph =>
  !!sharp && sharp.glyph.page >= 0;

/** A tap can be half a major footprint from the center. Trilinear sampling reaches up to three times the
 *  unrounded mip footprint, including the width of the coarser mip texels. Both must fit in the glyph border. */
function safeLevel(most: number, least: number, anisotropy: number): number {
  const major = 1 / least;
  const spread = anisotropy > 1 ? major / 2 : 0;
  const mip = Math.max(1 / most, major / anisotropy);
  const scale = Math.min((PAD - 3) / spread, PAD / (spread + 3 * mip));
  return Math.min(MAX_SHARP_LEVEL, Math.floor(Math.log2(scale)));
}

/**
 * A bake of `char`, a base color bake, sharper than it for drawing at `scale`
 * device pixels to one of its texels: the power of two at or above `scale`,
 * up to {@link MAX_SHARP_LEVEL}. Asks for that bake if it has not been, or for
 * the next level down where that one can never bake, and until it lands serves
 * the closest level that has: the lowest at or above the one wanted, else the
 * highest below it. When the least stretch is known, the bake must also fit the sampling footprint within the
 * atlas padding. Null when the base bake is the sharpest there is.
 */
export function sharperColorGlyph(
  char: BmFontChar, scale: number, leastScale = Infinity, anisotropy = 1,
): SharperColorGlyph | null {
  const source = sources.get(char);
  if (!source || !(scale > 1)) return null;
  const safe = leastScale === Infinity ? MAX_SHARP_LEVEL : safeLevel(scale, leastScale, anisotropy);
  if (safe < 1) return null;
  const wanted = Math.min(safe, Math.ceil(Math.log2(scale)));
  let asked = wanted;
  while (asked > 0 && requestLevel(source, asked) === null) asked--;
  const levels = levelsOf(source);
  for (let level = wanted; level <= safe; level++) if (ready(levels[level])) return levels[level]!;
  for (let level = wanted - 1; level > 0; level--) if (ready(levels[level])) return levels[level]!;
  return null;
}
