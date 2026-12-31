import type { FontStyle } from './fontStyle';
import { isExplicitCanvasFont, tryDynamicFace } from './dynamic/dynamicAtlas';
import { getFontFallbackPolicy } from './fallback';
import type { ResolveResult } from './resolveResult';

/**
 * Escalate a *single codepoint* to the dynamic tier when the atlas that
 * resolved for the run has no glyph for it.
 *
 * A baked MSDF atlas covers a fixed charset, so a run it serves can still
 * contain a character it never baked — an em dash, a curly quote. The dynamic
 * tier rasterizes on demand from installed fonts and can serve those.
 *
 * Returns a canvas-tier `ResolveResult` whose `dynamicFace` the caller drives
 * with `requestGlyph(cp)`, or `null` when escalation isn't available: under
 * policy `'none'`, which documents a miss as a *hard* miss, unless the family
 * was passed to `registerCanvasFont`, which outranks the policy; or with no
 * canvas to rasterize into (SSR, a jsdom test without one).
 */
export function resolveCanvasFallback(
  family: string,
  weight: number,
  style: FontStyle,
): ResolveResult | null {
  const result = tryCanvasFallback(family, weight, style);
  return typeof result === 'string' ? null : result;
}

export function tryCanvasFallback(
  family: string, weight: number, style: FontStyle,
): ResolveResult | 'blocked' | 'unavailable' {
  if (getFontFallbackPolicy() === 'none' && !isExplicitCanvasFont(family)) return 'blocked';
  const dynamicFace = tryDynamicFace(family, weight, style);
  return dynamicFace ? {
    entry: null,
    dynamicFace,
    resolved: { family, weight, style },
    // The dynamic tier rasterizes the real weight and style, so there is
    // nothing for the shader to fake.
    synthetic: { bold: false, italic: false },
    source: 'canvas',
  } : 'unavailable';
}
