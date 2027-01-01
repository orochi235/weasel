/**
 * The font size `em` and `ex` are of. The cascade computes it once per element
 * ({@link computeFontRelative}, called from `deriveStyle`), and every length
 * reader converts with {@link emsPer} against {@link fontSizeOf}.
 */

import { getOwn } from '@weasel-js/registry';

import { viewportUnitPx } from '../stylesheets/viewportUnits';
import { absolutePx } from './absoluteUnits';

/** CSS's `medium`, the size in effect where nothing sets one. */
export const DEFAULT_FONT_SIZE = 16;

// No font metrics are at hand here, so `ex` takes CSS's fallback of half an em.
const EMS: Readonly<Record<string, number>> = { em: 1, ex: 0.5 };

type Viewport = { readonly width: number; readonly height: number };

/** How many px one of an absolute unit or a root em is. */
export function fixedPx(unit: string, rootSize = DEFAULT_FONT_SIZE): number | undefined {
  const u = unit.toLowerCase();
  return u === 'rem' ? rootSize : absolutePx(u);
}

/** The user units in one CSS length unit in its drawing context. */
export function lengthScale(
  unit: string, fontSize: number, rootSize?: number, media?: Viewport, percentOf?: number,
): number | undefined {
  if (unit === '') return 1;
  if (unit === '%') return percentOf === undefined ? undefined : percentOf / 100;
  const ems = emsPer(unit);
  if (ems !== undefined) return ems * fontSize;
  return fixedPx(unit, rootSize) ?? (media && viewportUnitPx(unit, media));
}

/** How many ems one of `unit` is; `undefined` for a unit that is not font-relative. */
export function emsPer(unit: string): number | undefined {
  return getOwn(EMS, unit.toLowerCase());
}

// CSS Fonts 4's table for a 16px `medium`, and its suggested step for the two relative keywords.
const KEYWORD_PX: Readonly<Record<string, number>> = {
  'xx-small': 9, 'x-small': 10, small: 13, medium: DEFAULT_FONT_SIZE,
  large: 18, 'x-large': 24, 'xx-large': 32, 'xxx-large': 48,
};
const KEYWORD_SCALE: Readonly<Record<string, number>> = { larger: 1.2, smaller: 1 / 1.2 };

/** What a `font-size` keyword stands for: a size in user units, or a multiple
 *  of the parent's size; `undefined` for anything else. */
export function fontSizeKeyword(raw: string): { size: number } | { scale: number } | undefined {
  const word = raw.trim().toLowerCase();
  const size = getOwn(KEYWORD_PX, word);
  if (size != null) return { size };
  const scale = getOwn(KEYWORD_SCALE, word);
  return scale == null ? undefined : { scale };
}

const NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?';
const DIMENSION = new RegExp(`^\\s*(${NUMBER})\\s*([a-z%]*)\\s*$`, 'i');
const FONT_RELATIVE = new RegExp(`(?<![\\w.])(${NUMBER})(em|ex)(?![\\w%])`, 'gi');

/** Property names whose values are lengths, and so may be written in `em` or `ex`. */
const LENGTH_PROPERTIES = ['stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'letter-spacing'] as const;

type FontRelativeStyle = { [K in 'font-size' | 'line-height' | (typeof LENGTH_PROPERTIES)[number]]?: string };

/** A `font-size` value in user units, a relative one taken against
 *  `parentSize`; `undefined` for a unit that is not converted. */
export function computedFontSize(raw: string, parentSize: number, rootSize?: number, media?: Viewport): number | undefined {
  const word = fontSizeKeyword(raw);
  if (word) return 'size' in word ? word.size : word.scale * parentSize;
  const m = DIMENSION.exec(raw);
  if (!m) return undefined;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const scale = lengthScale(unit, parentSize, rootSize, media, parentSize);
  return scale === undefined ? undefined : n * scale;
}

/** The font size in effect at `style`, in user units. */
export function fontSizeOf(style: { readonly 'font-size'?: string }): number {
  const raw = style['font-size'];
  if (raw == null) return DEFAULT_FONT_SIZE;
  return computedFontSize(raw, DEFAULT_FONT_SIZE) ?? DEFAULT_FONT_SIZE;
}

/** `value` with each font-relative length in it as the user units it is at font size `size`, written in `unit`: bare for
 *  the style map, `px` where the result is read as CSS. */
export const fontRelativeComputed = (value: string, size: number, unit: '' | 'px' = ''): string =>
  value.replace(FONT_RELATIVE, (_, n: string, em: string) => `${Number(n) * emsPer(em)! * size}${unit}`);

/**
 * Rewrite, in place, the font-relative values an element just set as the user
 * units they compute to: its `font-size` against `parentSize`, then its lengths
 * against that size. A child then inherits the computed length, as CSS has it,
 * and not a multiple of its own font size.
 */
export function computeFontRelative(style: FontRelativeStyle, parentSize: number, rootSize?: number, media?: Viewport): void {
  const raw = style['font-size'];
  if (raw != null && (/(?:%|em|ex|vw|vh|vmin|vmax)\s*$/i.test(raw) || fontSizeKeyword(raw))) {
    const size = computedFontSize(raw, parentSize, rootSize, media);
    if (size != null) style['font-size'] = String(size);
  }
  const size = fontSizeOf(style);
  const lineHeight = style['line-height'];
  if (lineHeight !== undefined) {
    const m = DIMENSION.exec(lineHeight);
    const unit = m?.[2].toLowerCase();
    if (m && unit) {
      const scale = lengthScale(unit, size, rootSize, media, size);
      if (scale !== undefined) style['line-height'] = `${Number(m[1]) * scale}px`;
    }
  }
  for (const prop of LENGTH_PROPERTIES) {
    const value = style[prop];
    if (value == null) continue;
    style[prop] = fontRelativeComputed(value, size);
  }
}
