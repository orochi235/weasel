import { describe, it, expect, beforeEach } from 'vitest';
import type { BmFont, BmFontChar, ResolveResult } from '@weasel-js/font';
import { _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import type { PlacedGlyph } from './layout/layoutRuns';
import { placedGlyphOutline, TextOutlinesError } from './glyphOutlines';

beforeEach(() => { _resetFontOutlinesForTests(); });

/** An em dash a fallback face with no outlines drew on the canvas tier, its bake `page` away. */
function fallbackDash(page: number): PlacedGlyph {
  const resolved: ResolveResult = {
    entry: null, source: 'canvas', resolved: { family: 'system-fallback', weight: 400, style: 'normal' },
    synthetic: { bold: false, italic: false },
  };
  const glyph: BmFontChar = {
    id: 0x2014, x: 0, y: 0, width: page < 0 ? 0 : 20, height: page < 0 ? 0 : 4,
    xoffset: 0, yoffset: 0, xadvance: 22, page,
  };
  return {
    run: 0, cell: 0, cp: 0x2014, fontSize: 40, resolved, metrics: {} as PlacedGlyph['metrics'],
    font: {} as BmFont, glyph, x: 0, baselineY: 0, advance: 22, step: 22,
  };
}

describe('placedGlyphOutline', () => {
  it('throws for a fallback glyph with no outline whether or not its bake has landed', () => {
    expect(() => placedGlyphOutline(fallbackDash(-1), 0, 0, 'textToPath')).toThrow(TextOutlinesError);
    expect(() => placedGlyphOutline(fallbackDash(0), 0, 0, 'textToPath')).toThrow(TextOutlinesError);
    expect(placedGlyphOutline(fallbackDash(-1), 0, 0, 'textClusters', true)).toBeNull();
  });
});
