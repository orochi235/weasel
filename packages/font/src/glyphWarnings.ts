/**
 * Warnings about what the registered fonts cannot serve. Text is laid out per
 * frame, so each is claimed once through the fallback warning gate, which the
 * registry and fallback resets both clear.
 */
import { claimFallbackWarning } from './fallback';
import { nothingRendersWarned } from './registerFontWarnings';
import type { FontStyle } from './fontStyle';
import { isFontPending } from './registerFont';
import type { ResolveResult } from './resolveResult';

/**
 * Say, once per face and code point, that no tier has a glyph for it: not `family`, the face the run resolved to,
 * nor the dynamic tier under `requested`, the family the run asked for, which is the one escalation rasterizes.
 */
export function warnMissingGlyph(
  { resolved: { family, weight, style }, source }: ResolveResult,
  requested: string,
  cp: number,
  fallback: 'missing' | 'blocked' | 'unavailable',
): void {
  const variant = source === 'atlas' ? weight : weight >= 600 ? 'bold' : 'regular';
  const key = JSON.stringify(['missing-glyph', source, family, variant, style, requested, cp]);
  if (!claimFallbackWarning(key)) return;
  const canvas = requested === family ? '' : ` under "${requested}"`;
  const reason = fallback === 'missing'
    ? 'No installed font the browser matches for it has the character either.'
    : fallback === 'unavailable'
      ? 'The canvas rasterizer is unavailable here. Bake the character into the atlas.'
      : `Bake it into the atlas, or call registerCanvasFont("${requested}") to serve ` +
        'missing codepoints from installed fonts.';
  console.warn(
    `weasel: no glyph for ${codePointName(cp)} in "${family}" ${variant}/${style}, and the dynamic tier could not ` +
    `rasterize it${canvas} — skipping the character. ${reason}`,
  );
}

/** `U+2014 ("—")`, or what `cp` is where no character has it. */
function codePointName(cp: number): string {
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) return `${cp}, which is not a code point,`;
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')} (${JSON.stringify(String.fromCodePoint(cp))})`;
}

/**
 * Say, once per face, that text set in it has no metrics and lays out as
 * nothing. Silent while the face is still loading, which is late rather than
 * missing, and when the registry has already said why it cannot render.
 */
export function warnNoMetrics(family: string, weight: number, style: FontStyle): void {
  if (isFontPending(family, weight, style)) return;
  if (nothingRendersWarned(family, weight, style)) return;
  if (!claimFallbackWarning(`no-metrics|${family}|${weight}|${style}`)) return;
  console.warn(
    `weasel: no metrics for "${family}" ${weight}/${style} — neither ` +
    `an atlas nor an outline face resolved, so every run set in it lays out as ` +
    `nothing. Register it with registerFont / registerCanvasFont / ` +
    `registerFontOutlines. If you did, check for a duplicated @weasel-js/font in ` +
    `node_modules — its registry is module state, so a second copy is a second, ` +
    `empty one.`,
  );
}
