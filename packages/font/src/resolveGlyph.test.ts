import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { _resetFontRegistryForTests, type AtlasResolveResult } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import { setFontFallbackPolicy, _resetFallbackForTests } from './fallback';
import {
  registerCanvasFont, resetBakeBudget, _resetDynamicFontsForTests, __setGlyphRasterizerForTests,
} from './dynamic/dynamicAtlas';
import { BAKE_SIZE } from './dynamic/glyphRasterizer';
import { glyphOutline, registerFontOutlines, _resetFontOutlinesForTests } from './outline/registering/outlineRegistry';
import { registerTestFont } from './testing/registerTestFont';
import type { FaceMetrics } from './faceMetrics';
import { glyphMetricsOf } from './glyphMetrics';
import { glyphIn, resolveGlyph } from './resolveGlyph';

const MISSING = 0xe000;
const MARK = 0x0301;
const JOINER = 0x200d;

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: (_f, _w, _s, cp) => {
      if (cp === MISSING || cp === JOINER) return { width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 0 };
      const advance = cp === MARK ? 0 : 22;
      return { width: 20, height: 24, alpha: new Uint8ClampedArray(20 * 24).fill(255), left: -8, top: 26, advance };
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function registerOutlineFace(family: string, faceMetrics?: FaceMetrics): Promise<void> {
  registerFontOutlines(family, { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      faceMetrics, unitsPerEm: 1000, ascender: 0.8, kernOf: (l: number, r: number) => (l === 65 && r === 66 ? -0.05 : 0),
      advanceOf: (cp: number) => (cp === 65 || cp === 66 ? 0.6 : null),
      glyphD: () => 'M0 0L1 0L1 -1Z',
    }),
  });
  glyphOutline(family, 400, 'normal', 65);
  await new Promise<void>((r) => setTimeout(r, 0));
}

describe('glyphMetricsOf', () => {
  it('reads an atlas in its bake-size units', async () => {
    await registerTestFont('inter');
    const resolved = resolveFontVariant('inter', 400, 'normal');
    const m = glyphMetricsOf(resolved)!;
    const font = resolved.entry!.font;
    expect(m.size).toBe(font.info.size);
    expect(m.base).toBe(font.common.base);
    expect(m.advanceOf(65)).toBe(font.charMap.get(65)!.xadvance);
    expect(m.advanceOf(MISSING)).toBeNull();
  });

  it('reads a parsed face in ems', async () => {
    await registerOutlineFace('solo');
    const m = glyphMetricsOf(resolveFontVariant('solo', 400, 'normal'))!;
    expect([m.size, m.base, m.advanceOf(65), m.advanceOf(67), m.kernOf(65, 66)]).toEqual([1, 0.8, 0.6, null, -0.05]);
  });

  it.each([{ ascent: 0.9 }, { descent: 0.2 }])('treats a partial vertical pair as absent (%o)', async (faceMetrics) => {
    await registerOutlineFace('solo', faceMetrics);
    const outline = glyphMetricsOf(resolveFontVariant('solo', 400, 'normal'))!;
    expect([outline.ascent, outline.descent]).toEqual([0.8, undefined]);

    await registerTestFont('inter');
    const atlas = resolveFontVariant('inter', 400, 'normal');
    atlas.entry!.font.faceMetrics = faceMetrics;
    const metrics = glyphMetricsOf(atlas)!;
    expect([metrics.ascent, metrics.descent]).toEqual([metrics.base, undefined]);
  });

  it('measures a canvas face on request', () => {
    registerCanvasFont('Dyn');
    const m = glyphMetricsOf(resolveFontVariant('Dyn', 400, 'normal'))!;
    expect(m.size).toBe(BAKE_SIZE);
    expect(m.advanceOf(65)).toBe(22);
    expect(m.advanceOf(MISSING)).toBeNull();
    expect([m.ascent, m.descent]).toEqual([40, 8]);
  });

  it('reads a face measured again in place', () => {
    registerCanvasFont('Dyn');
    const resolved = resolveFontVariant('Dyn', 400, 'normal');
    const m = glyphMetricsOf(resolved)!;
    const font = resolved.dynamicFace!.font;
    expect([m.ascent, m.descent]).toEqual([40, 8]);
    font.faceMetrics = { ascent: 30 / BAKE_SIZE, descent: 6 / BAKE_SIZE };
    expect(m.ascent).toBeCloseTo(30);
    expect(m.descent).toBeCloseTo(6);
    font.faceMetrics = undefined;
    font.common.base = 33;
    expect([m.ascent, m.descent]).toEqual([33, undefined]);
  });

  it('is one object per face, and none for a miss', async () => {
    await registerTestFont('inter');
    expect(glyphMetricsOf(resolveFontVariant('inter', 400, 'normal')))
      .toBe(glyphMetricsOf(resolveFontVariant('inter', 400, 'normal')));
    setFontFallbackPolicy('none');
    expect(glyphMetricsOf(resolveFontVariant('never-registered', 400, 'normal'))).toBeUndefined();
  });
});

describe('glyphIn', () => {
  it('finds no glyph for a code point a canvas face cannot measure', () => {
    registerCanvasFont('Dyn');
    const resolved = resolveFontVariant('Dyn', 400, 'normal');
    expect(glyphIn(resolved, MISSING)).toBeNull();
    expect(glyphIn(resolved, 65)).toMatchObject({ advance: 22, font: resolved.dynamicFace!.font });
  });

  it('finds a default-ignorable code point a canvas face serves as nothing', () => {
    registerCanvasFont('Dyn');
    expect(glyphIn(resolveFontVariant('Dyn', 400, 'normal'), JOINER)).toMatchObject({ advance: 0 });
  });

  it('finds a zero-advance glyph still waiting for its bake', () => {
    registerCanvasFont('Dyn');
    resetBakeBudget(0);
    const hit = glyphIn(resolveFontVariant('Dyn', 400, 'normal'), MARK);
    expect(hit).not.toBeNull();
    expect(hit!.glyph!.page).toBe(-1);
  });

  it('has geometry and no atlas record on the outline tier', async () => {
    await registerOutlineFace('solo');
    const resolved = resolveFontVariant('solo', 400, 'normal');
    expect(glyphIn(resolved, 65)).toMatchObject({ advance: 0.6, font: null, glyph: null });
    expect(glyphIn(resolved, 67)).toBeNull();
  });
});

describe('resolveGlyph', () => {
  it('escalates a code point the atlas lacks to the dynamic tier', async () => {
    await registerTestFont('inter');
    const resolved = resolveFontVariant('inter', 400, 'normal');
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', 65)!.resolved).toBe(resolved);
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', 0x2014)!.resolved.source).toBe('canvas');
  });

  it('does not warn for a default-ignorable code point the dynamic tier serves as nothing', async () => {
    await registerTestFont('inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolved = resolveFontVariant('inter', 400, 'normal');
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', JOINER)!.resolved.source).toBe('canvas');
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', MISSING)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('U+E000');
  });

  it('warns once per code point for a miss, and not at all when told not to', async () => {
    await registerTestFont('inter');
    setFontFallbackPolicy('none');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolved = resolveFontVariant('inter', 400, 'normal');

    expect(resolveGlyph(resolved, 'inter', 400, 'normal', 0x2015, false)).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', 0x2014)).toBeNull();
    resolveGlyph(resolved, 'inter', 400, 'normal', 0x2014);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('U+2014');
  });
});

describe('the missing-glyph warning for a substituted run', () => {
  it('names the family the run asked for as the one to enroll, since escalation rasterizes under it', async () => {
    await registerTestFont('inter');
    setFontFallbackPolicy('none');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const inter = resolveFontVariant('inter', 400, 'normal') as AtlasResolveResult;
    const resolved = { ...inter, substituted: { requested: 'Brand', resolved: 'inter' } };

    expect(resolveGlyph(resolved, 'Brand', 400, 'normal', 0x2014)).toBeNull();
    expect(warn.mock.calls[0]![0]).toContain('in "inter"');
    expect(warn.mock.calls[0]![0]).toContain('registerCanvasFont("Brand")');
  });
});

describe('glyphIn and resolveGlyph into a given object', () => {
  it('write the answer into it and return it, and leave it be on a miss', async () => {
    await registerTestFont('inter');
    const resolved = resolveFontVariant('inter', 400, 'normal');
    const into = { resolved, metrics: glyphMetricsOf(resolved)!, advance: -1, font: null, glyph: null };
    const fresh = glyphIn(resolved, 65)!;
    expect(glyphIn(resolved, 65, into)).toBe(into);
    expect(into).toEqual(fresh);
    expect(resolveGlyph(resolved, 'inter', 400, 'normal', 66, true, into)).toBe(into);
    expect(into.glyph).toBe(resolved.entry!.font.charMap.get(66));
    into.advance = -1;
    expect(glyphIn(resolved, MISSING, into)).toBeNull();
    expect(into.advance).toBe(-1);
  });
});

it('distinguishes missing-glyph warnings by resolved face and requested family', async () => {
  await registerTestFont('C');
  await registerTestFont('C', 700);
  await registerTestFont('C|A');
  setFontFallbackPolicy('none');
  const faces = [
    { family: 'C', weight: 400, requested: 'A|B' },
    { family: 'C|A', weight: 400, requested: 'B' },
    { family: 'C', weight: 700, requested: 'A|B' },
  ];
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  for (const { family, weight, requested } of faces) {
    const resolved = resolveFontVariant(family, weight, 'normal');
    expect(resolveGlyph(resolved, requested, weight, 'normal', MISSING)).toBeNull();
  }
  expect(warn).toHaveBeenCalledTimes(3);
});

it('reports an unavailable canvas even for an enrolled family', async () => {
  await registerTestFont('inter');
  _resetDynamicFontsForTests();
  vi.stubGlobal('OffscreenCanvas', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  registerCanvasFont('inter');
  const resolved = resolveFontVariant('inter', 400, 'normal');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(resolveGlyph(resolved, 'inter', 400, 'normal', MISSING)).toBeNull();
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('canvas rasterizer is unavailable'));
});
