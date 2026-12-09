/**
 * Which tier serves a variant when an atlas would have to fake it, and what the substitute policy says when it can
 * serve nothing.
 */
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { _resetFontRegistryForTests } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import { warmFonts } from './warmFonts';
import { _resetFallbackForTests } from './fallback';
import { _resetDynamicFontsForTests } from './dynamic/dynamicAtlas';
import { registerFontOutlines, _resetFontOutlinesForTests } from './outline/outlineRegistry';
import type { OutlineFace } from './outline/OutlineFace';
import { registerTestFont } from './testing/registerTestFont';

let warn: MockInstance<typeof console.warn>;
const warnings = (): string[] => warn.mock.calls.map((c) => c[0] as string);

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
  _resetFontOutlinesForTests();
});

describe('an outline face beside an atlas that would fake it', () => {
  it('draws the outline face registered for the weight, not the regular atlas made bold', async () => {
    await registerTestFont('F', 400);
    const face: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null };
    registerFontOutlines('F', { weight: 700 }, new ArrayBuffer(4), { parser: () => face });

    expect(resolveFontVariant('F', 700, 'normal').entry).toBeNull();
    await warmFonts([{ family: 'F', weight: 700 }]);
    const result = resolveFontVariant('F', 700, 'normal');

    expect(result.source).toBe('outline');
    expect(result.outlineFace).toBe(face);
    expect(result.synthetic).toEqual({ bold: false, italic: false });
  });
});

describe('warming a variant an atlas face of another weight draws', () => {
  it('waits on that face\'s outline, which shapes its text, not the outline of the weight asked for', async () => {
    await registerTestFont('F', 400);
    const stalled = vi.fn(() => new Promise<OutlineFace>(() => {}));
    registerFontOutlines('F', { weight: 450 }, new ArrayBuffer(4), { parser: stalled });
    let settled = false;
    void warmFonts([{ family: 'F', weight: 450 }]).then(() => { settled = true; });
    await new Promise((r) => setTimeout(r, 0));

    expect(resolveFontVariant('F', 450, 'normal').resolved.weight).toBe(400);
    expect(settled).toBe(true);
    expect(stalled).not.toHaveBeenCalled();
  });
});

describe('the substitute policy warning once', () => {
  it('warns once per family, style and weight bucket, not once per weight', async () => {
    await registerTestFont('Inter', 400);
    for (const weight of [400, 401.5, 402, 450]) resolveFontVariant('Comic', weight, 'normal');
    expect(warnings()).toHaveLength(1);
    resolveFontVariant('Comic', 700, 'normal');
    expect(warnings()).toHaveLength(2);
  });
});
