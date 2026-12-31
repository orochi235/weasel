/**
 * Which tier serves a variant when an atlas would have to fake it, and what the substitute policy says when it can
 * serve nothing.
 */
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { _resetFontRegistryForTests, registerFont } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import { faceMetricsFor } from './atlasState';
import { faceMetricsOf } from './faceMetrics';
import { warmFonts } from './warmFonts';
import { setDefaultFontFamily, _resetFallbackForTests } from './fallback';
import { _resetDynamicFontsForTests } from './dynamic/dynamicAtlas';
import { outlineFace, registerFontOutlines, _resetFontOutlinesForTests } from './outline/registering/outlineRegistry';
import type { OutlineFace } from './outline/parsing/OutlineFace';
import { registerTestFont } from './testing/registerTestFont';

let warn: MockInstance<typeof console.warn>;
const warnings = (): string[] => warn.mock.calls.map((c) => c[0] as string);

beforeEach(() => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
  vi.unstubAllGlobals();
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

describe('a pending miss', () => {
  const idleOutline = (family: string, weight: number) => registerFontOutlines(
    family, { weight }, new ArrayBuffer(4), { parser: () => new Promise<OutlineFace>(() => {}) },
  );

  it('awaits the face of the family that will serve it, not the variant asked for', () => {
    void registerFont('Inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
    expect(resolveFontVariant('Inter', 450, 'normal')).toMatchObject({
      entry: null, resolved: { family: 'Inter', weight: 450 }, awaiting: { family: 'Inter', weight: 400, style: 'normal' },
    });
  });

  it('awaits the substitute\'s face that will serve it, past an idle outline for the weight asked for', () => {
    setDefaultFontFamily('Inter');
    void registerFont('Inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
    idleOutline('Inter', 450);
    expect(resolveFontVariant('Nowhere', 450, 'normal')).toMatchObject({
      resolved: { family: 'Nowhere', weight: 450 }, awaiting: { family: 'Inter', weight: 400, style: 'normal' },
    });
  });

  it('awaits the variant itself while its own outline loads', () => {
    idleOutline('Serif', 700);
    expect(resolveFontVariant('Serif', 700, 'normal').awaiting).toEqual({ family: 'Serif', weight: 700, style: 'normal' });
  });

  it('awaits nothing where no face is on its way', () => {
    expect(resolveFontVariant('Nowhere', 400, 'normal').awaiting).toBeUndefined();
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

describe('the exact metrics lookup beside an outline for an atlas face', () => {
  it('answers the atlas\'s metrics, absent ones included, as resolving the variant does', async () => {
    await registerTestFont('F', 400);
    const face: OutlineFace = {
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null,
      faceMetrics: { underline: { offset: 0.1, thickness: 0.05 } },
    };
    registerFontOutlines('F', { weight: 400 }, new ArrayBuffer(4), { parser: () => face });
    outlineFace('F', 400, 'normal');
    await new Promise((r) => setTimeout(r, 0));
    expect(outlineFace('F', 400, 'normal')).toBe(face);

    const result = resolveFontVariant('F', 400, 'normal');
    expect(result.source).toBe('atlas');
    expect(faceMetricsOf(result)).toBeUndefined();
    expect(faceMetricsFor('F', 400, 'normal')).toBeUndefined();
  });

  it('answers a loaded outline face\'s metrics where no atlas has the variant', async () => {
    const face: OutlineFace = {
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null,
      faceMetrics: { underline: { offset: 0.1, thickness: 0.05 } },
    };
    registerFontOutlines('G', { weight: 400 }, new ArrayBuffer(4), { parser: () => face });
    await warmFonts([{ family: 'G', weight: 400 }]);
    expect(faceMetricsFor('G', 400, 'normal')).toEqual(face.faceMetrics);
  });
});
