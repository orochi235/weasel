import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadFontOutlines, registerFontOutlines, type BmFont, type BmFontChar, type ResolveResult } from '@weasel-js/font';
import { _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import type { PlacedGlyph } from './layout/layoutRuns';
import type { ResolvedRun } from './runs/resolveRuns';
import { paintsOf, placedGlyphOutline, TextOutlinesError } from './glyphOutlines';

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

  it('names the state of a fallback face whose registered outlines are loading or failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerFontOutlines('system-fallback', {}, new ArrayBuffer(4));
    expect(() => placedGlyphOutline(fallbackDash(0), 0, 0, 'textToPath'))
      .toThrow(expect.objectContaining({ reason: 'outlines-loading' }));
    await loadFontOutlines('system-fallback');
    expect(() => placedGlyphOutline(fallbackDash(0), 0, 0, 'textToPath'))
      .toThrow(expect.objectContaining({ reason: 'outlines-failed' }));
  });
});

describe('paintsOf', () => {
  const fill = { paint: { color: '#000' } };
  const heads = { markerEnd: 'arrow' };
  const run = (stroke?: ResolvedRun['stroke']): ResolvedRun => ({ fill, ...(stroke ? { stroke } : {}) }) as unknown as ResolvedRun;

  it('gives a run whose stroke draws only heads a paint of its own, whichever run comes first', () => {
    for (const runs of [[run(heads), run()], [run(), run(heads)]]) {
      const { paints, paintOf } = paintsOf(runs);
      expect(new Set(paintOf).size).toBe(2);
      const withHeads = runs.findIndex((r) => r.stroke !== undefined);
      expect(paints[paintOf[withHeads]!]!.stroke).toBe(heads);
      expect(paints[paintOf[1 - withHeads]!]!.stroke).toBeUndefined();
    }
  });
});
