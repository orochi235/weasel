/**
 * `@weasel-js/font/sfnt` — font containers unpacked into standalone sfnt bytes, and the glyph records
 * of a TrueType `glyf` table read into points and components.
 *
 * A `.ttc` collection or a `.dfont` holds several faces, and opentype.js parses neither. These run
 * before any parser and need no browser, so a consumer bringing its own parser can use them alone.
 * `readGlyphs` is the one `glyf` reader: a glyph it reads as `null` is malformed for every reader. `glyphPathData`
 * draws one as a path, its components placed.
 *
 * @packageDocumentation
 */

export { isDataForkFont, isFontCollection, postScriptNameOf, sfntFromCollection } from './outline/container/sfnt';
export { readGlyphs } from './outline/variation/glyf';
export { glyphPathData } from './outline/variation/glyphOutline';
export type {
  Bounds,
  Component,
  Glyph,
  GlyphReader,
  Points,
} from './outline/variation/glyf';
