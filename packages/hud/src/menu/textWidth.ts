import {
  glyphMetricsOf, cachedFontVariant, isDefaultIgnorable, resolveColorCluster, resolveGlyph, type ResolvedGlyph,
} from '@weasel-js/font';
import { clusterStops } from './segments';

const SOFT_HYPHEN = 0xad;

/** How a face advances text: `units` is what `cp` adds to a line after `prev`, its kerning with `prev` included, or
 *  null when it draws nothing and kerning reads through it; `cluster` is what a whole grapheme cluster adds when it
 *  draws as one color glyph, else null; `px` turns a sum of them into pixels. */
interface Advance {
  units(prev: number | null, cp: number): number | null;
  cluster(text: string): number | null;
  px(units: number): number;
}

/** Each code point a renderer draws counts alike. */
const estimateIn = (fontSize: number): Advance => ({
  units: (_, cp) => (isDefaultIgnorable(cp) ? null : 1),
  cluster: () => null,
  px: (count) => count * fontSize * 0.55,
});

/** How `fontFamily` advances text at `fontSize` in `weight`: as the renderer lays that weight out, by its face's
 *  advances and kerning, a code point the face lacks by the fallback glyph drawn for it, and an emoji cluster by its
 *  one color glyph; or an estimate before the face loads. A soft hyphen is invisible and kerned through, as an
 *  unwrapped line draws it, and any other default-ignorable code point the face has no glyph for takes no width. */
function advanceIn(fontSize: number, fontFamily: string, weight = 400): Advance {
  const resolved = cachedFontVariant(fontFamily, weight, 'normal');
  const metrics = glyphMetricsOf(resolved);
  if (!metrics) return estimateIn(fontSize);
  const inUnits = (g: ResolvedGlyph): number => g.advance * metrics.size / g.metrics.size;
  return {
    units(prev, cp) {
      if (cp === SOFT_HYPHEN) return null;
      const own = metrics.advanceOf(cp);
      if (own === null && isDefaultIgnorable(cp)) return 0;
      if (own === null) {
        const fallback = resolveGlyph(resolved, fontFamily, weight, 'normal', cp, false);
        return fallback ? inUnits(fallback) : metrics.size * 0.55;
      }
      return own + (prev === null ? 0 : metrics.kernOf(prev, cp));
    },
    cluster(text) {
      const color = resolveColorCluster(resolved, fontFamily, weight, 'normal', text);
      return color ? inUnits(color) : null;
    },
    px: (units) => units * fontSize / metrics.size,
  };
}

/** No cluster without a code unit from U+2000 up draws as one color glyph, so most text skips segmenting. */
const MAY_HOLD_EMOJI = /[\u2000-\uffff]/;

/** Adds one grapheme cluster, `chars[from..to)`, to a running sum: its units, and the code point kerning reads from next. */
function addCluster(a: Advance, chars: readonly string[], from: number, to: number, sum: { units: number; prev: number | null }): void {
  const whole = to - from > 1 || chars[from]!.length > 1 || chars[from]!.charCodeAt(0) >= 0x2000
    ? a.cluster(chars.slice(from, to).join(''))
    : null;
  if (whole !== null) { sum.units += whole; sum.prev = null; return; }
  for (let i = from; i < to; i++) {
    const cp = chars[i]!.codePointAt(0)!;
    const u = a.units(sum.prev, cp);
    if (u !== null) { sum.units += u; sum.prev = cp; }
  }
}

function widthBy(text: string, a: Advance): number {
  if (!MAY_HOLD_EMOJI.test(text)) {
    let units = 0;
    let prev: number | null = null;
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      const u = a.units(prev, cp);
      if (u !== null) { units += u; prev = cp; }
    }
    return a.px(units);
  }
  const chars = Array.from(text);
  const stops = clusterStops(text);
  const sum = { units: 0, prev: null as number | null };
  for (let k = 1; k < stops.length; k++) addCluster(a, chars, stops[k - 1]!, stops[k]!, sum);
  return a.px(sum.units);
}

/** A width for `text` with no face to measure it in. */
export function estimateWidth(text: string, fontSize: number): number {
  return widthBy(text, estimateIn(fontSize));
}

/** Width of `text` at `fontSize` in `fontFamily` and `weight`, as the text command lays it out. A face not loaded
 *  yet gives an estimate; `faceGeneration` moves when it lands. */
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
  const sum = { units: 0, prev: null as number | null };
  let best = 0;
  for (let k = 1; k < stops.length; k++) {
    addCluster(a, chars, stops[k - 1]!, stops[k]!, sum);
    if (a.px(sum.units + (a.units(sum.prev, ELLIPSIS_CP) ?? 0)) <= maxWidth) best = stops[k]!;
  }
  return chars.slice(0, best).join('').trimEnd() + ELLIPSIS;
}
