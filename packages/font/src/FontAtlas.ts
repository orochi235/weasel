/**
 * BmFont JSON types and parser for the MSDF atlas format produced by
 * msdf-bmfont-xml. The parser builds accelerator maps (charMap, kerningMap)
 * for O(1) glyph and kerning lookup during layout.
 */

import { parseFaceMetrics, type FaceMetrics } from './faceMetrics';
import { isFiniteNumber } from '@weasel-js/registry';

/** The face an atlas was generated from, and the size in pixels it was generated at. */
export interface BmFontInfo {
  face: string;
  size: number;
}

/** Font-wide vertical metrics and the atlas page dimensions, in pixels. */
export interface BmFontCommon {
  lineHeight: number;
  base: number;
  scaleW: number;
  scaleH: number;
}

/** One glyph: where it sits in the atlas page (`x`/`y`/`width`/`height`),
 *  where to draw it relative to the pen (`xoffset`/`yoffset`), and how far the
 *  pen then advances. */
export interface BmFontChar {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  xoffset: number;
  yoffset: number;
  xadvance: number;
  page: number;
  /** Set on a glyph whose atlas rect holds its own colors, on a page of the
   *  dynamic tier's color set: an emoji. It is painted as it is, untinted. */
  color?: true;
}

/** A kerning pair: `amount` px to add to the advance when `second` follows
 *  `first`. Codepoints, not glyph indices. */
export interface BmFontKerning {
  first: number;
  second: number;
  amount: number;
}

/** A parsed MSDF atlas: the BmFont record plus the `charMap` / `kerningMap`
 *  accelerators layout reads per glyph. */
export interface BmFont {
  info: BmFontInfo;
  common: BmFontCommon;
  chars: BmFontChar[];
  kernings: BmFontKerning[];
  charMap: Map<number, BmFontChar>;
  kerningMap: Map<number, Map<number, number>>;
  /** The font's own decoration and script metrics, when the bake recorded
   *  them. Not part of the BMFont format: `gen-font` adds it as a top-level
   *  `faceMetrics` block, and an atlas without one leaves layout on its
   *  defaults. */
  faceMetrics?: FaceMetrics;
  /** Atlas texels over which the distance field runs from 0 to 1, edge at
   *  0.5 — msdf-bmfont-xml's `distanceField.distanceRange`. Absent when the
   *  file does not record it. */
  distanceRange?: number;
}

/** Two-glyph fixture for unit tests. */
export const FIXTURE_FONT = {
  info: { face: 'Inter', size: 32 },
  common: { lineHeight: 38, base: 29, scaleW: 512, scaleH: 512 },
  chars: [
    { id: 65, x: 0,  y: 0, width: 22, height: 28, xoffset: 1, yoffset: 4, xadvance: 23, page: 0 },
    { id: 66, x: 24, y: 0, width: 20, height: 28, xoffset: 2, yoffset: 4, xadvance: 22, page: 0 },
  ],
  kernings: [
    { first: 65, second: 66, amount: -1 },
  ],
};

const CHAR_FIELDS = ['id', 'x', 'y', 'width', 'height', 'xoffset', 'yoffset', 'xadvance', 'page'] as const;
const KERNING_FIELDS = ['first', 'second', 'amount'] as const;

/** Throws, naming the field, unless `entry` is an object whose every one of `fields` is a finite number: layout and
 *  the quads it draws read each of them. */
type NumericField = (typeof CHAR_FIELDS)[number] | (typeof KERNING_FIELDS)[number];

function checkFinite(name: string, entry: unknown, fields: readonly NumericField[]): void {
  if (typeof entry !== 'object' || entry === null) throw new Error(`parseBmFont: ${name} must be an object`);
  for (const f of fields) {
    const v = (entry as Record<string, unknown>)[f];
    if (!isFiniteNumber(v)) throw new Error(`parseBmFont: ${name}.${f} must be a finite number`);
  }
}

/** Validate a BmFont JSON document and build its lookup maps. Throws with the
 *  missing or malformed field named. */
export function parseBmFont(raw: unknown): BmFont {
  if (typeof raw !== 'object' || raw === null) throw new Error('parseBmFont: expected object');
  const r = raw as Record<string, unknown>;

  if (!r.info || typeof r.info !== 'object') throw new Error('parseBmFont: missing info');
  if (!r.common || typeof r.common !== 'object') throw new Error('parseBmFont: missing common');
  if (!Array.isArray(r.chars)) throw new Error('parseBmFont: chars must be an array');

  const info = r.info as BmFontInfo;
  const common = r.common as BmFontCommon;
  // Every advance and quad divides by these, so a bad one is NaN geometry.
  const positive: Array<[string, unknown]> = [
    ['info.size', info.size], ['common.scaleW', common.scaleW], ['common.scaleH', common.scaleH],
  ];
  for (const [name, value] of positive) {
    if (typeof value !== 'number' || !(value > 0) || !Number.isFinite(value)) {
      throw new Error(`parseBmFont: ${name} must be a positive number`);
    }
  }
  for (const field of ['lineHeight', 'base'] as const) {
    if (!isFiniteNumber(common[field])) throw new Error(`parseBmFont: common.${field} must be a number`);
  }
  const chars = r.chars as BmFontChar[];
  const kernings: BmFontKerning[] = Array.isArray(r.kernings)
    ? (r.kernings as BmFontKerning[])
    : [];

  chars.forEach((ch, i) => {
    checkFinite(`chars[${i}]`, ch, CHAR_FIELDS);
    // The registry holds one atlas image per face, so a glyph on another page
    // would sample page 0's texels at its rect.
    if (ch.page !== 0) throw new Error(`parseBmFont: chars[${i}].page is ${ch.page}; only single-page atlases are supported`);
  });
  kernings.forEach((k, i) => checkFinite(`kernings[${i}]`, k, KERNING_FIELDS));

  const charMap = new Map<number, BmFontChar>();
  for (const ch of chars) charMap.set(ch.id, ch);

  const kerningMap = new Map<number, Map<number, number>>();
  for (const k of kernings) {
    let inner = kerningMap.get(k.first);
    if (!inner) { inner = new Map(); kerningMap.set(k.first, inner); }
    inner.set(k.second, k.amount);
  }

  const faceMetrics = parseFaceMetrics(r.faceMetrics);
  const range = (r.distanceField as { distanceRange?: unknown } | undefined)?.distanceRange;
  return {
    info, common, chars, kernings, charMap, kerningMap,
    ...(faceMetrics ? { faceMetrics } : {}),
    ...(isFiniteNumber(range) && range > 0 ? { distanceRange: range } : {}),
  };
}
