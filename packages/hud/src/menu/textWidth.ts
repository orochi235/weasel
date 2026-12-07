import { glyphMetricsOf, cachedFontVariant, isDefaultIgnorable } from '@weasel-js/font';
import { clusterStops } from './segments';

const SOFT_HYPHEN = 0xad;

/** How a face advances text: `units` is what `cp` adds to a line after `prev`, its kerning with `prev` included, or
 *  null when it draws nothing and kerning reads through it; `px` turns a sum of them into pixels. */
interface Advance { units(prev: number | null, cp: number): number | null; px(units: number): number }

/** Each code point a renderer draws counts alike. */
const estimateIn = (fontSize: number): Advance => ({
  units: (_, cp) => (isDefaultIgnorable(cp) ? null : 1),
  px: (count) => count * fontSize * 0.55,
});

/** How `fontFamily` advances text at `fontSize` in `weight`: by the advances and kerning of the face the renderer
 *  lays that weight out with, or an estimate before it loads. A soft hyphen is invisible and kerned through, as an unwrapped line draws it, and any other
 *  default-ignorable code point the face has no glyph for takes no width. */
function advanceIn(fontSize: number, fontFamily: string, weight = 400): Advance {
  const metrics = glyphMetricsOf(cachedFontVariant(fontFamily, weight, 'normal'));
  if (!metrics) return estimateIn(fontSize);
  return {
    units(prev, cp) {
      if (cp === SOFT_HYPHEN) return null;
      const advance = metrics.advanceOf(cp) ?? (isDefaultIgnorable(cp) ? 0 : metrics.size * 0.55);
      return advance + (prev === null ? 0 : metrics.kernOf(prev, cp));
    },
    px: (units) => units * fontSize / metrics.size,
  };
}

function widthBy(text: string, a: Advance): number {
  let units = 0;
  let prev: number | null = null;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const u = a.units(prev, cp);
    if (u !== null) { units += u; prev = cp; }
  }
  return a.px(units);
}

/** A width for `text` with no face to measure it in. */
export function estimateWidth(text: string, fontSize: number): number {
  return widthBy(text, estimateIn(fontSize));
}

/** Width of `text` at `fontSize` in `fontFamily` and `weight`, from the advances and kerning of the face the text
 *  command lays it out with. A face not loaded yet gives an estimate; `faceGeneration` moves when it lands. */
export function textWidth(text: string, fontSize: number, fontFamily: string, weight = 400): number {
  return widthBy(text, advanceIn(fontSize, fontFamily, weight));
}

const ELLIPSIS = '…';
const ELLIPSIS_CP = 0x2026;

/** `text` held to one line of `maxWidth` px at `fontSize` in `fontFamily`, as CSS `text-overflow: ellipsis` holds a
 *  label: whole when it fits, else cut at a grapheme cluster and ended with `…`, and empty when not even `…` fits. */
export function ellipsize(text: string, maxWidth: number, fontSize: number, fontFamily: string): string {
  const a = advanceIn(fontSize, fontFamily);
  if (widthBy(text, a) <= maxWidth) return text;
  if (!(widthBy(ELLIPSIS, a) <= maxWidth)) return '';
  // The longest prefix, in whole clusters, that fits with the ellipsis after it, every prefix tried: kerning
  // against the ellipsis can let a longer prefix fit where a shorter one does not.
  const chars = Array.from(text);
  const stops = clusterStops(text);
  let units = 0;
  let prev: number | null = null;
  let best = 0;
  for (let i = 0, k = 1; i < chars.length; i++) {
    const cp = chars[i]!.codePointAt(0)!;
    const u = a.units(prev, cp);
    if (u !== null) { units += u; prev = cp; }
    if (stops[k] !== i + 1) continue;
    k++;
    if (a.px(units + (a.units(prev, ELLIPSIS_CP) ?? 0)) <= maxWidth) best = i + 1;
  }
  return chars.slice(0, best).join('').trimEnd() + ELLIPSIS;
}
