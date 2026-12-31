/**
 * Synthetic small caps: lowercase drawn as capitals at a smaller size, the
 * way a browser synthesizes `font-variant: small-caps` for a face with no
 * `smcp` feature. It is the one run style that sizes characters within a run
 * differently, so it reports a per-unit size map beside the text.
 *
 * It reads the text *after* `textTransform`, as CSS does: `uppercase` leaves
 * nothing to shrink, and `lowercase` shrinks everything.
 */

import { faceMetricsOf, cachedFontVariant, type FaceMetrics, type FontStyle } from '@weasel-js/font';
import { shapesWithFeature } from '../layout/shaping/shaperRegistry';
import type { TextShaper } from '../layout/shaping/shaperSeam';
import { graphemeEnds } from '../measure/graphemes';
import { caseLocale, mappedPieces, type RunSourceMap } from './textTransform';

/** The CSS `font-variant-caps` keywords the run model carries. `normal` is an
 *  explicit override: a run can turn off small caps it would inherit. */
export type FontVariantCaps = 'normal' | 'small-caps';

/**
 * The small-caps size, as a fraction of the run's, for a face that states no
 * x-height and cap height. 0.7 is the factor Chromium and WebKit synthesize
 * with.
 */
export const SMALL_CAPS_SCALE = 0.7;

/** The small-caps size for a face: its x-height over its cap height, so a
 *  small capital stands as tall as its lowercase letters do, or
 *  {@link SMALL_CAPS_SCALE} where the face lacks either. */
export function smallCapsScale(face?: FaceMetrics): number {
  const x = face?.xHeight;
  const cap = face?.capHeight;
  if (x === undefined || cap === undefined || x >= cap) return SMALL_CAPS_SCALE;
  return x / cap;
}

/** The small-caps scale a run set in `(family, weight, style)` gets —
 *  resolved through the font registry exactly as layout resolves the run. */
export function smallCapsScaleFor(family: string, weight: number, style: FontStyle): number {
  return smallCapsScale(faceMetricsOf(cachedFontVariant(family, weight, style)));
}

/** Whether a run set in `(family, weight, style)` draws small caps from the face's own `smcp` glyphs, as
 *  `shaper` finds them, rather than synthesizing them as {@link smallCapsText} does. Every reader
 *  of small caps asks here, so the canvas and the edit overlay set the same capitals. `shaper` defaults to
 *  the registered one, as layout's does; a caller laying out with its own passes that one here too. */
export function hasOwnSmallCaps(
  family: string, weight: number, style: FontStyle, shaper?: TextShaper | null,
): boolean {
  return shapesWithFeature(family, weight, style, 'smcp', shaper);
}

/** Whether small caps draws `ch` as a smaller capital: whether it has a
 *  capital other than itself under `lang`, a BCP 47 tag. */
export function isSmallCapsLetter(ch: string, lang?: string): boolean {
  return ch.toLocaleUpperCase(caseLocale(lang)) !== ch;
}

/** A run's drawn text under small caps. `small[i]` says whether UTF-16 unit
 *  `i` of `text` draws at the small size; absent when none does. */
export interface SmallCapsText {
  text: string;
  srcMap?: RunSourceMap;
  small?: readonly boolean[];
}

/**
 * Apply small caps to a run's drawn text. `srcMap` is the map `textTransform`
 * already produced for it, if any; the result's map composes the two, so
 * each drawn unit still names the source character it came from. Capitals
 * are `lang`'s, so `i` is drawn `İ` under `tr`.
 *
 * Whether a grapheme cluster shrinks is decided for the cluster whole; what it
 * draws comes from uppercasing the run's whole text, so a mapping that reads
 * context (Lithuanian drops the dot after a soft-dotted `i`, Greek reads the
 * letter before) draws as it maps. A code point that maps to nothing draws
 * nothing, and its source joins the span of the one before it.
 */
export function smallCapsText(text: string, srcMap?: RunSourceMap, lang?: string): SmallCapsText {
  const locale = caseLocale(lang);
  const upper = (s: string): string => s.toLocaleUpperCase(locale);
  const cps = Array.from(text);
  const pieces = mappedPieces(cps, upper(text), upper);
  let out = '';
  const small: boolean[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let resized = false;
  let anySmall = false;
  let at = 0;
  let cp = 0;
  let clusterStart = 0;
  /** Units the last code point that drew anything produced. */
  let last = 0;
  // A grapheme cluster shrinks whole, so a combining mark stays with the letter it sits on.
  for (const clusterEnd of graphemeEnds(text)) {
    const cluster = text.slice(clusterStart, clusterEnd);
    const shrink = upper(cluster) !== cluster;
    anySmall ||= shrink;
    for (const ch of cluster) {
      const piece = shrink ? (pieces ? pieces[cp] : upper(ch)) : ch;
      cp++;
      if (piece.length !== ch.length) resized = true;
      const start = srcMap ? srcMap.starts[at] : at;
      const end = srcMap ? srcMap.ends[at] : at + ch.length;
      if (piece.length === 0) {
        for (let k = ends.length - last; k < ends.length; k++) ends[k] = end;
      } else {
        for (let k = 0; k < piece.length; k++) {
          small.push(shrink);
          starts.push(start);
          ends.push(end);
        }
        last = piece.length;
      }
      out += piece;
      at += ch.length;
    }
    clusterStart = clusterEnd;
  }
  if (!anySmall) return srcMap ? { text, srcMap } : { text };
  const map = resized
    ? { length: srcMap?.length ?? text.length, starts, ends }
    : srcMap;
  return { text: out, ...(map ? { srcMap: map } : {}), small };
}
