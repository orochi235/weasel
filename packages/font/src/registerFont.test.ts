import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  registerFont, getAtlasFont,
  fontRegistry, isFontPending,
  _resetFontRegistryForTests,
} from './registerFont';
import { listAtlasFonts, listFontWeights } from './fontCatalog';
import { warmFonts } from './warmFonts';
import { resolveFontVariant } from './resolveFontVariant';
import { resolveCanvasFallback } from './canvasFallback';
import { setFontFallbackPolicy, _resetFallbackForTests } from './fallback';
import { FIXTURE_FONT } from './FontAtlas';
import { interBytes } from './pbt.fixture';
import {
  registerCanvasFont, _resetDynamicFontsForTests, __setGlyphRasterizerForTests,
} from './dynamic/dynamicAtlas';
import { BAKE_SIZE } from './dynamic/glyphRasterizer';
import { registerTestFont } from './testing/registerTestFont';
import { subscribeGlyphReady } from './glyphReady';
import { registerFontOutlines, outlineStatus, _resetFontOutlinesForTests } from './outline/registering/outlineRegistry';

function stubFetch() {
  const encoder = new TextEncoder();
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.endsWith('.json')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(FIXTURE_FONT),
      });
    }
    if (url.endsWith('.png')) {
      return Promise.resolve({
        ok: true,
        blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })),
      });
    }
    return Promise.reject(new Error(`unexpected url: ${url}`));
  }) as typeof fetch;

  global.createImageBitmap = vi.fn().mockResolvedValue({
    width: 512, height: 512, close: vi.fn(),
  } as unknown as ImageBitmap);
}

beforeEach(() => {
  _resetFontRegistryForTests();
  stubFetch();
});
afterEach(() => vi.unstubAllGlobals());

describe('registerFont', () => {
  it('stores a parsed BmFont after successful fetch', async () => {
    await registerFont('inter', {}, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const entry = getAtlasFont('inter', 400, 'normal');
    expect(entry).not.toBeNull();
    expect(entry!.font.info.face).toBe('Inter');
    expect(entry!.font.charMap.size).toBe(2);
  });

  it('calling twice for the same family is a no-op (returns same entry)', async () => {
    await registerFont('inter', {}, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const first = getAtlasFont('inter', 400, 'normal');
    await registerFont('inter', {}, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const second = getAtlasFont('inter', 400, 'normal');
    expect(first).toBe(second);
    expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBe(2);
  });

  it('getAtlasFont returns null for unknown family', () => {
    expect(getAtlasFont('unknown', 400, 'normal')).toBeNull();
  });

  it('rejects with an informative error when fetch fails', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('network error'));
    await expect(
      registerFont('bad', {}, '/bad.json', '/bad.png'),
    ).rejects.toThrow('weasel registerFont');
  });

  it('rejects a variant registered again with other URLs, eager or lazy, and keeps the first', async () => {
    await registerFont('inter', {}, '/a.json', '/a.png');
    const first = getAtlasFont('inter', 400, 'normal');
    await registerFont('inter', {}, '/a.json', '/a.png');
    await expect(registerFont('inter', {}, '/b.json', '/b.png')).rejects.toThrow(/"inter" 400\/normal.*\/a\.json and \/a\.png, not \/b\.json and \/b\.png/);
    await expect(registerFont('inter', {}, '/b.json', '/b.png', { lazy: true })).rejects.toThrow(/replace: true/);
    expect(getAtlasFont('inter', 400, 'normal')).toBe(first);
  });

  it('swaps in other URLs with replace, fetching them for a loaded variant', async () => {
    await registerFont('inter', {}, '/a.json', '/a.png');
    const first = getAtlasFont('inter', 400, 'normal');
    await registerFont('inter', {}, '/b.json', '/b.png', { replace: true });
    expect(getAtlasFont('inter', 400, 'normal')).not.toBe(first);
    expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toContain('/b.json');
    await registerFont('inter', {}, '/b.json', '/b.png');
  });

  it('closes the atlas image a replacement takes the place of, and a superseded fetch\'s', async () => {
    const made: { close: ReturnType<typeof vi.fn> }[] = [];
    global.createImageBitmap = vi.fn(() => {
      const bitmap = { width: 512, height: 512, close: vi.fn() };
      made.push(bitmap);
      return Promise.resolve(bitmap as unknown as ImageBitmap);
    }) as unknown as typeof createImageBitmap;
    await registerFont('inter', {}, '/a.json', '/a.png');
    await registerFont('inter', {}, '/b.json', '/b.png', { replace: true });
    expect(made.map((b) => b.close.mock.calls.length)).toEqual([1, 0]);

    const stub = global.fetch as ReturnType<typeof vi.fn>;
    const answer = stub.getMockImplementation() as (url: string) => Promise<Response>;
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    stub.mockImplementation((url: string) => (url.startsWith('/c') ? held.then(() => answer(url)) : answer(url)));
    const slow = registerFont('inter', {}, '/c.json', '/c.png', { replace: true });
    await registerFont('inter', {}, '/d.json', '/d.png', { replace: true });
    release();
    await slow;
    await vi.waitFor(() => expect(made.map((b) => b.close.mock.calls.length)).toEqual([1, 1, 0, 1]));
    expect(getAtlasFont('inter')!.bitmap).toBe(made[2]);
  });

  it('holds the URLs of the atlas still drawn when a replacement fails to fetch', async () => {
    await registerFont('inter', {}, '/a.json', '/a.png');
    const first = getAtlasFont('inter', 400, 'normal');
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('404'));
    await expect(registerFont('inter', {}, '/b.json', '/b.png', { replace: true })).rejects.toThrow(/404/);
    expect(getAtlasFont('inter', 400, 'normal')).toBe(first);
    await expect(registerFont('inter', {}, '/c.json', '/c.png')).rejects.toThrow(/\/a\.json and \/a\.png, not \/c\.json/);
    await registerFont('inter', {}, '/a.json', '/a.png');
  });

  it('rejects an atlas image that is not the size its metrics describe, keeping the face it would replace', async () => {
    await registerFont('inter', {}, '/a.json', '/a.png');
    const first = getAtlasFont('inter')!;
    const stale = { width: 1024, height: 1024, close: vi.fn() };
    vi.mocked(global.createImageBitmap).mockResolvedValueOnce(stale as unknown as ImageBitmap);
    await expect(registerFont('inter', {}, '/b.json', '/b.png', { replace: true }))
      .rejects.toThrow('/b.png is 1024 × 1024, but /b.json describes a 512 × 512 atlas');
    expect(getAtlasFont('inter')).toBe(first);
    expect(stale.close).toHaveBeenCalledTimes(1);
    expect(first.bitmap.close).not.toHaveBeenCalled();
  });

  it('keeps a superseded fetch from landing over its replacement', async () => {
    const stub = global.fetch as ReturnType<typeof vi.fn>;
    const answer = stub.getMockImplementation() as (url: string) => Promise<Response>;
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    stub.mockImplementationOnce((url: string) => held.then(() => answer(url)));
    const slow = registerFont('inter', {}, '/a.json', '/a.png');
    await registerFont('inter', {}, '/b.json', '/b.png', { replace: true });
    const replaced = getAtlasFont('inter', 400, 'normal');
    expect(replaced).not.toBeNull();
    release();
    await slow;
    expect(getAtlasFont('inter', 400, 'normal')).toBe(replaced);
  });

  it.each([true, false])('follows the replacement when it succeeds=%s', async (succeeds) => {
    const stub = vi.mocked(global.fetch);
    const answer = stub.getMockImplementation()!;
    let releaseStale!: () => void;
    let releaseActive!: () => void;
    const stale = new Promise<void>((resolve) => { releaseStale = resolve; });
    const active = new Promise<void>((resolve) => { releaseActive = resolve; });
    stub.mockImplementation((url, init) => {
      const path = String(url);
      if (path.startsWith('/a')) return stale.then(() => answer(url, init));
      return active.then(() => {
        if (!succeeds) throw new Error('replacement failed');
        return answer(url, init);
      });
    });
    const original = registerFont('inter', {}, '/a.json', '/a.png');
    const family = warmFonts(['inter']);
    const variant = warmFonts([{ family: 'inter' }]);
    const settled = vi.fn();
    void original.then(settled, settled);
    const replacement = registerFont('inter', {}, '/b.json', '/b.png', { replace: true });
    const outcomes = Promise.allSettled([original, family, variant, replacement]);
    if (succeeds) {
      releaseStale();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(settled).not.toHaveBeenCalled();
      releaseActive();
      expect((await outcomes).map((result) => result.status)).toEqual(Array(4).fill('fulfilled'));
    } else {
      releaseActive();
      await expect(replacement).rejects.toThrow('replacement failed');
      releaseStale();
      expect((await outcomes).map((result) => result.status)).toEqual(Array(4).fill('rejected'));
    }
  });

  it('points a lazy declaration at the URLs that replace its own', async () => {
    const declared = registerFont('inter', {}, '/a.json', '/a.png', { lazy: true });
    registerFont('inter', {}, '/b.json', '/b.png', { lazy: true, replace: true });
    await warmFonts(['inter']);
    await declared;
    const urls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(urls).toEqual(['/b.json', '/b.png']);
  });

  it('takes other URLs after the first ones failed to load', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('network error'));
    await expect(registerFont('inter', {}, '/bad.json', '/bad.png')).rejects.toThrow();
    await registerFont('inter', {}, '/a.json', '/a.png');
    expect(getAtlasFont('inter', 400, 'normal')).not.toBeNull();
  });
});

describe('registerFont variants', () => {
  it('stores regular and bold separately under the same family', async () => {
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    expect(getAtlasFont('inter', 400, 'normal')).not.toBeNull();
    expect(getAtlasFont('inter', 700, 'normal')).not.toBeNull();
    expect(getAtlasFont('inter', 400, 'normal')).not.toBe(getAtlasFont('inter', 700, 'normal'));
  });

  it('stores italic separately from normal', async () => {
    await registerFont('inter', { style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    await registerFont('inter', { style: 'italic' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    expect(getAtlasFont('inter', 400, 'normal')).not.toBe(getAtlasFont('inter', 400, 'italic'));
  });

  it('does not drop a variant when the second-issued call resolves before the first (concurrent race)', async () => {
    // Regression for 7aa2a347: registerFont used to snapshot the family's
    // Map before its awaits, so if two variants of the same new family are
    // registered concurrently (e.g. weight 400 and 700 via Promise.all) and
    // the second-issued call's fetches resolve first, the first-issued
    // call's stale snapshot (still undefined) would recreate the family Map
    // on completion and silently drop whichever variant landed first.
    //
    // Gate the first-issued call's metrics fetch on a manually-released
    // promise so the second-issued call's registerFont() provably resolves
    // first, then release the gate — deterministic ordering, no timers.
    let firstJsonCallSeen = false;
    let releaseFirstMetrics: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseFirstMetrics = resolve;
    });

    const encoder = new TextEncoder();
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('.json')) {
        if (!firstJsonCallSeen) {
          firstJsonCallSeen = true;
          // First-issued call (weight 400): metrics fetch waits for release.
          return gate.then(() => ({
            ok: true,
            json: () => Promise.resolve(FIXTURE_FONT),
          }));
        }
        // Second-issued call (weight 700): resolves immediately.
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(FIXTURE_FONT),
        });
      }
      if (url.endsWith('.png')) {
        return Promise.resolve({
          ok: true,
          blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })),
        });
      }
      return Promise.reject(new Error(`unexpected url: ${url}`));
    }) as typeof fetch;

    global.createImageBitmap = vi.fn().mockResolvedValue({
      width: 512, height: 512, close: vi.fn(),
    } as unknown as ImageBitmap);

    const firstCall = registerFont('newfam', { weight: 400 }, '/fonts/newfam/newfam.json', '/fonts/newfam/newfam.png');
    const secondCall = registerFont('newfam', { weight: 700 }, '/fonts/newfam/newfam.json', '/fonts/newfam/newfam.png');

    // The second-issued call is unblocked and resolves first.
    await secondCall;
    // Now release the first-issued call's gated metrics fetch.
    releaseFirstMetrics();
    await firstCall;

    expect(getAtlasFont('newfam', 400, 'normal')).not.toBeNull();
    expect(getAtlasFont('newfam', 700, 'normal')).not.toBeNull();
  });
});

describe('resolveFontVariant', () => {
  it('returns exact match with no synthetic flags', async () => {
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 400, 'normal');
    expect(r.entry).not.toBeNull();
    expect(r.synthetic).toEqual({ bold: false, italic: false });
  });

  it('falls back from missing italic to normal with synthetic.italic=true', async () => {
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 400, 'italic');
    expect(r.entry).not.toBeNull();
    expect(r.synthetic).toEqual({ bold: false, italic: true });
  });

  it('falls back from missing bold to regular with synthetic.bold=true', async () => {
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 700, 'normal');
    expect(r.entry).not.toBeNull();
    expect(r.synthetic).toEqual({ bold: true, italic: false });
  });

  it('falls back from missing bold-italic to bold with synthetic.italic=true (real bold)', async () => {
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 700, 'italic');
    expect(r.entry).not.toBeNull();
    expect(r.synthetic).toEqual({ bold: false, italic: true });
  });

  it('falls back from missing bold-italic to italic with synthetic.bold=true (real italic)', async () => {
    await registerFont('inter', { weight: 400, style: 'italic' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 700, 'italic');
    expect(r.entry).not.toBeNull();
    expect(r.synthetic).toEqual({ bold: true, italic: false });
  });

  it('prefers the nearer weight in the same bucket', async () => {
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    await registerFont('inter', { weight: 900, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 750, 'normal');
    expect(r.entry).toBe(getAtlasFont('inter', 700, 'normal'));
  });

  it('breaks weight-distance ties by picking the heavier weight', async () => {
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    await registerFont('inter', { weight: 900, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 800, 'normal');
    expect(r.entry).toBe(getAtlasFont('inter', 900, 'normal'));
  });

  it('returns null entry when the family has no variants', () => {
    const r = resolveFontVariant('missing', 400, 'normal');
    expect(r.entry).toBeNull();
    expect(r.synthetic).toEqual({ bold: false, italic: false });
  });

  it('reports resolved weight/style on exact match', async () => {
    await registerFont('inter', { weight: 700, style: 'italic' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 700, 'italic');
    expect(r.resolved).toEqual({ family: 'inter', weight: 700, style: 'italic' });
  });

  it('reports resolved weight/style after step 2 nearest-weight fallback', async () => {
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 750, 'normal');
    // Resolved to the registered 700 — cache key must use 700, not the requested 750.
    expect(r.resolved).toEqual({ family: 'inter', weight: 700, style: 'normal' });
  });

  it('reports resolved weight/style after step 4 italic-drop fallback', async () => {
    await registerFont('inter', { weight: 700, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const r = resolveFontVariant('inter', 700, 'italic');
    expect(r.resolved).toEqual({ family: 'inter', weight: 700, style: 'normal' });
  });

  it('reports requested weight/style when nothing resolves (null entry)', () => {
    const r = resolveFontVariant('missing', 750, 'italic');
    expect(r.entry).toBeNull();
    expect(r.resolved).toEqual({ family: 'missing', weight: 750, style: 'italic' });
  });
});

describe('resolveFontVariant — canvas-dynamic tier', () => {
  beforeEach(() => {
    _resetDynamicFontsForTests();
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({
        width: 20, height: 24, alpha: new Uint8ClampedArray(20 * 24).fill(255),
        left: -8, top: 26, advance: 22,
      }),
    });
  });

  it('serves a canvas-registered family with no baked atlas as source "canvas"', () => {
    registerCanvasFont('Futura');
    const r = resolveFontVariant('Futura', 400, 'normal');
    expect(r.entry).toBeNull();
    expect(r.source).toBe('canvas');
    expect(r.dynamicFace).toBeDefined();
    expect(r.dynamicFace!.font.info.size).toBe(BAKE_SIZE);
    expect(r.resolved).toEqual({ family: 'Futura', weight: 400, style: 'normal' });
    expect(r.synthetic).toEqual({ bold: false, italic: false });
  });

  it('baked always wins: a registered atlas shadows the canvas registration', async () => {
    await registerFont('Futura', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    registerCanvasFont('Futura');
    const r = resolveFontVariant('Futura', 400, 'normal');
    expect(r.entry).not.toBeNull();
    expect(r.source).toBe('atlas');
    expect(r.dynamicFace).toBeUndefined();
  });

  it('dynamic face carries the requested weight/style (real bold, no synthetic)', () => {
    registerCanvasFont('Futura');
    const r = resolveFontVariant('Futura', 700, 'italic');
    expect(r.source).toBe('canvas');
    expect(r.dynamicFace!.weight).toBe(700);
    expect(r.dynamicFace!.style).toBe('italic');
    expect(r.synthetic).toEqual({ bold: false, italic: false });
  });

  it('an unregistered family is still a plain miss', () => {
    const r = resolveFontVariant('Nope', 400, 'normal');
    expect(r.entry).toBeNull();
    expect(r.source).toBe('atlas');
    expect(r.dynamicFace).toBeUndefined();
  });

  it('serves the canvas tier when the fallback chain finds no anchor among the baked variants', async () => {
    // Only a 700/italic atlas is baked, but 400/normal is requested. The chain
    // has no same-style (normal) or same-weight (400) anchor to select, so it
    // falls through to the canvas tier — which rasterizes a clean 400/normal
    // upright rather than mangling the 700/italic baked atlas synthetically.
    await registerFont('Futura', { weight: 700, style: 'italic' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    registerCanvasFont('Futura');
    const r = resolveFontVariant('Futura', 400, 'normal');
    expect(r.source).toBe('canvas');
    expect(r.dynamicFace).toBeDefined();
  });

  it('draws a family with any face in one of its own, across the weight buckets and styles', async () => {
    await registerFont('Brand', { weight: 300 }, '/b3.json', '/b3.png');
    expect(resolveFontVariant('Brand', 700, 'normal')).toMatchObject({
      resolved: { family: 'Brand', weight: 300, style: 'normal' }, synthetic: { bold: true, italic: false },
    });
    expect(resolveFontVariant('Brand', 800, 'italic').synthetic).toEqual({ bold: true, italic: true });

    await registerFont('Heavy', { weight: 700 }, '/h.json', '/h.png');
    expect(resolveFontVariant('Heavy', 400, 'normal')).toMatchObject({
      resolved: { weight: 700 }, synthetic: { bold: false, italic: false },
    });

    await registerFont('Slant', { weight: 500, style: 'italic' }, '/s.json', '/s.png');
    expect(resolveFontVariant('Slant', 400, 'normal')).toMatchObject({
      resolved: { family: 'Slant', weight: 500, style: 'italic' }, synthetic: { bold: false, italic: false },
    });
  });

  it('partial-baked family with only one variant still resolves via the synthetic fallback chain, not the canvas tier', async () => {
    await registerFont('Futura', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    registerCanvasFont('Futura');
    const r = resolveFontVariant('Futura', 700, 'italic');
    expect(r.entry).not.toBeNull();
    expect(r.source).toBe('atlas');
    expect(r.dynamicFace).toBeUndefined();
    expect(r.synthetic).toEqual({ bold: true, italic: true });
  });
});

describe('listFontWeights', () => {
  it('reports the weights a family has on either tier, once each, lightest first', async () => {
    await registerTestFont('Inter', 700, 'normal');
    await registerTestFont('Inter', 400, 'italic');
    await registerTestFont('Inter', 400, 'normal');
    registerFontOutlines('Inter', { weight: 300 }, () => new ArrayBuffer(4));
    registerFontOutlines('Inter', { weight: 700, style: 'italic' }, () => new ArrayBuffer(4));
    registerFontOutlines('Roboto', { weight: 900 }, () => new ArrayBuffer(4));
    expect(listFontWeights('Inter')).toEqual([300, 400, 700]);
    expect(listFontWeights('Roboto')).toEqual([900]);
    _resetFontOutlinesForTests();
  });

  it('is empty for a family nothing registered', () => {
    expect(listFontWeights('Nope')).toEqual([]);
  });
});

describe('listAtlasFonts', () => {
  it('reports each registered family with its variants', async () => {
    await registerTestFont('Inter', 400, 'normal');
    await registerTestFont('Inter', 700, 'normal');
    await registerTestFont('Roboto', 400, 'italic');

    expect(listAtlasFonts()).toEqual([
      { family: 'Inter', variants: [{ weight: 400, style: 'normal' }, { weight: 700, style: 'normal' }] },
      { family: 'Roboto', variants: [{ weight: 400, style: 'italic' }] },
    ]);
  });

  it('reflects each family with its variants, and notifies once per variant that lands', async () => {
    const listener = vi.fn();
    const off = fontRegistry.subscribe(listener);
    await registerTestFont('Inter', 400, 'normal');
    await registerTestFont('Inter', 700, 'normal');
    await registerTestFont('Inter', 700, 'normal');
    const entries = fontRegistry.entries();
    expect(entries.map((e) => [e.key, [...e.value.keys()]])).toEqual([['Inter', ['400|normal', '700|normal']]]);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
  });

  it('is empty before anything registers', () => {
    expect(listAtlasFonts()).toEqual([]);
  });

  it('sorts variants by weight then style', async () => {
    await registerTestFont('Inter', 700, 'italic');
    await registerTestFont('Inter', 400, 'normal');
    await registerTestFont('Inter', 400, 'italic');

    expect(listAtlasFonts()[0].variants).toEqual([
      { weight: 400, style: 'italic' },
      { weight: 400, style: 'normal' },
      { weight: 700, style: 'italic' },
    ]);
  });
});

describe('resolveCanvasFallback', () => {
  beforeEach(() => {
    _resetFontRegistryForTests();
    _resetDynamicFontsForTests();
    _resetFallbackForTests();
  });

  function stubRasterizer() {
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({
        width: 12, height: 16, alpha: new Uint8ClampedArray(12 * 16).fill(255),
        left: -4, top: 18, advance: 14,
      }),
    });
  }

  it('serves the codepoint from the dynamic tier', () => {
    stubRasterizer();
    const out = resolveCanvasFallback('Inter', 400, 'normal');
    expect(out).not.toBeNull();
    expect(out!.source).toBe('canvas');
    expect(out!.dynamicFace).toBeDefined();
    // U+2014 is not in any atlas here; the face bakes it on request.
    expect(out!.dynamicFace!.requestGlyph(0x2014).xadvance).toBe(14);
  });

  it('reports the real weight and style, so nothing is synthesized', () => {
    stubRasterizer();
    const out = resolveCanvasFallback('Inter', 700, 'italic');
    expect(out!.resolved).toEqual({ family: 'Inter', weight: 700, style: 'italic' });
    expect(out!.synthetic).toEqual({ bold: false, italic: false });
  });

  it('declines under the "none" policy, which documents a hard miss', () => {
    stubRasterizer();
    setFontFallbackPolicy('none');
    expect(resolveCanvasFallback('Inter', 400, 'normal')).toBeNull();
  });

  it('escalates under the "none" policy for a family passed to registerCanvasFont', () => {
    stubRasterizer();
    setFontFallbackPolicy('none');
    registerCanvasFont('Inter');
    expect(resolveCanvasFallback('Inter', 400, 'normal')?.dynamicFace).toBeDefined();
  });

  it('declines rather than throwing when the rasterizer cannot serve', () => {
    // The environments this guards are SSR and any headless context without a
    // canvas, where constructing the rasterizer throws outright. Standing in
    // for that here with one that fails to measure — same reachable failure,
    // and it does not depend on what jsdom happens to provide.
    __setGlyphRasterizerForTests({
      faceMetrics: () => { throw new Error('no canvas'); },
      rasterize: () => { throw new Error('no canvas'); },
    });
    // Escalation is a nicety; it must not take the layout pass down with it.
    expect(() => resolveCanvasFallback('Inter', 400, 'normal')).not.toThrow();
    expect(resolveCanvasFallback('Inter', 400, 'normal')).toBeNull();
  });

  it('caches the face across calls', () => {
    stubRasterizer();
    const a = resolveCanvasFallback('Inter', 400, 'normal');
    const b = resolveCanvasFallback('Inter', 400, 'normal');
    expect(a!.dynamicFace).toBe(b!.dynamicFace);
  });
});

describe('registerFont and the glyph-ready signal', () => {
  it('notifies subscribers once a family is registered', async () => {
    // `subscribeGlyphReady` means "a glyph the renderer asked for can now
    // paint", which is exactly true of a family finishing registration: text
    // that was falling back to another face — or painting nothing — can now
    // paint from it. Both lazy tiers already fire it; the static path did not,
    // so a font registered mid-session left the canvas showing the pre-load
    // rendering until something unrelated forced a redraw. It also gates the
    // renderer's text-layout cache, which must not keep serving a layout
    // measured against the face this replaces.
    const seen = vi.fn();
    const unsubscribe = subscribeGlyphReady(seen);
    try {
      await registerFont('notify-me', {}, '/fonts/x.json', '/fonts/x.png');
      expect(seen).toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });

  it('does not notify when the variant was already registered', async () => {
    // The early return for an already-present variant does no work, so it has
    // nothing to announce — and a redraw per redundant call would be a cheap
    // way to pin the canvas at full tilt.
    await registerFont('already', {}, '/fonts/x.json', '/fonts/x.png');
    const seen = vi.fn();
    const unsubscribe = subscribeGlyphReady(seen);
    try {
      await registerFont('already', {}, '/fonts/x.json', '/fonts/x.png');
      expect(seen).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });
});

describe('isFontPending', () => {
  it('is true from registerFont until it resolves, for any variant of the family', async () => {
    const landing = registerFont('late', { weight: 700 }, '/late.json', '/late.png');

    expect(isFontPending('late', 400, 'normal')).toBe(true);
    expect(isFontPending('other')).toBe(false);
    await landing;
    expect(isFontPending('late', 700, 'normal')).toBe(false);
  });

  it('is false once a registration fails, and the failure wakes subscribers', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('down'));
    const failing = registerFont('broken', {}, '/b.json', '/b.png').catch(() => {});
    const redraw = vi.fn();
    const unsubscribe = subscribeGlyphReady(redraw);

    await failing;

    expect(isFontPending('broken')).toBe(false);
    expect(redraw).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('is cleared by the registry reset seam even with a fetch outstanding', () => {
    global.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch;
    void registerFont('stuck', {}, '/s.json', '/s.png');

    _resetFontRegistryForTests();

    expect(isFontPending('stuck')).toBe(false);
  });
});

describe('registerFont — lazy', () => {
  const fetchCalls = () => (global.fetch as ReturnType<typeof vi.fn>).mock.calls.length;

  it('fetches nothing until text resolves the family', () => {
    void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    expect(fetchCalls()).toBe(0);
    expect(getAtlasFont('inter')).toBeNull();
  });

  it('starts the fetch on first resolve, answers a pending miss, and wakes subscribers when it lands', async () => {
    const landed = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    const redraw = vi.fn();
    const unsubscribe = subscribeGlyphReady(redraw);

    const first = resolveFontVariant('inter', 400, 'normal');
    expect(first.entry).toBeNull();
    expect(first.substituted).toBeUndefined();
    expect(fetchCalls()).toBe(2);
    expect(isFontPending('inter')).toBe(true);

    await landed;
    expect(redraw).toHaveBeenCalled();
    expect(resolveFontVariant('inter', 400, 'normal').entry).not.toBeNull();
    // A second resolve does not fetch again.
    expect(fetchCalls()).toBe(2);
    unsubscribe();
  });

  it('resolves the landed atlas from inside the wake-up it sends', async () => {
    const landed = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    // A subscriber that re-resolves synchronously — React's
    // useSyncExternalStore does — must not still be told the face is on its way.
    const seen: (unknown)[] = [];
    const unsubscribe = subscribeGlyphReady(() => {
      seen.push(resolveFontVariant('inter', 400, 'normal').entry);
    });
    resolveFontVariant('inter', 400, 'normal');
    await landed;
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0]).not.toBeNull();
    unsubscribe();
  });

  it('is pending before anything asks, so a first layout defers its warning', () => {
    void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    expect(isFontPending('inter')).toBe(true);
    expect(fetchCalls()).toBe(0);
  });

  it('does not substitute another family, or reach the outline tier, while its atlas is on the way', () => {
    return (async () => {
      await registerFont('other', {}, '/o.json', '/o.png');
      _resetFontOutlinesForTests();
      registerFontOutlines('inter', {}, new ArrayBuffer(8), {
        parser: () => new Promise(() => {}),
      });
      void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const r = resolveFontVariant('inter', 400, 'normal');
      expect(r.entry).toBeNull();
      expect(r.substituted).toBeUndefined();
      expect(r.source).toBe('atlas');
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
      _resetFontOutlinesForTests();
    })();
  });

  it('does not substitute another family while an outline-only family\'s bytes are on the way', async () => {
    await registerFont('other', {}, '/o.json', '/o.png');
    _resetFontOutlinesForTests();
    registerFontOutlines('helvetica', {}, new ArrayBuffer(8), {
      parser: () => new Promise(() => {}),
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Twice: the first call starts the load, the second finds it loading.
    for (let i = 0; i < 2; i++) {
      const r = resolveFontVariant('helvetica', 400, 'normal');
      expect(r.entry).toBeNull();
      expect(r.substituted).toBeUndefined();
      expect(r.resolved.family).toBe('helvetica');
    }
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    _resetFontOutlinesForTests();
  });

  it('is what a substitution falls back to when it is the first family registered', async () => {
    const landed = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const pending = resolveFontVariant('missing', 400, 'normal');
    expect(pending.entry).toBeNull();
    expect(pending.awaiting).toEqual({ family: 'inter', weight: 400, style: 'normal' });
    expect(fetchCalls()).toBe(2);
    await landed;
    const r = resolveFontVariant('missing', 400, 'normal');
    expect(r.substituted).toEqual({ requested: 'missing', resolved: 'inter' });
    // Only the successful swap warns — never "unusable default" while it loaded.
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('loads only the variant asked for when that variant was declared', async () => {
    void registerFont('inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
    void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });

    resolveFontVariant('inter', 700, 'normal');
    const urls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(urls).toEqual(['/b.json', '/b.png']);
  });

  it('fetches no other declared variant for text set in a landed one', async () => {
    await registerFont('inter', { weight: 400 }, '/r.json', '/r.png');
    void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
    resolveFontVariant('inter', 400, 'normal');
    expect(fetchCalls()).toBe(2);
  });

  it('waits for the variant the chain lands on while it fetches, rather than a landed stand-in', async () => {
    await registerFont('inter', { weight: 400 }, '/r.json', '/r.png');
    const bold = registerFont('inter', { weight: 700 }, '/b.json', '/b.png');
    expect(resolveFontVariant('inter', 600, 'normal').entry).toBeNull();
    await bold;
    expect(resolveFontVariant('inter', 600, 'normal').resolved.weight).toBe(700);
  });

  it('waits for a declared exact variant rather than faking it from another', async () => {
    await registerFont('inter', { weight: 400 }, '/r.json', '/r.png');
    const bold = registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });

    const r = resolveFontVariant('inter', 700, 'normal');
    expect(r.entry).toBeNull();
    await bold;
    const after = resolveFontVariant('inter', 700, 'normal');
    expect(after.resolved.weight).toBe(700);
    expect(after.synthetic.bold).toBe(false);
  });

  it('lists a declared face before it loads', () => {
    void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
    expect(listAtlasFonts()).toEqual([{ family: 'inter', variants: [{ weight: 700, style: 'normal' }] }]);
    expect(listFontWeights('inter')).toEqual([700]);
    expect(fetchCalls()).toBe(0);
  });

  it('lists an eager face while it fetches, as it lists a declared one', () => {
    void registerFont('inter', { weight: 700 }, '/b.json', '/b.png');
    expect(listAtlasFonts()).toEqual([{ family: 'inter', variants: [{ weight: 700, style: 'normal' }] }]);
    expect(listFontWeights('inter')).toEqual([700]);
  });

  it('an eager registration of a declared variant loads it now', async () => {
    const lazy = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    await registerFont('inter', {}, '/i.json', '/i.png');
    expect(getAtlasFont('inter')).not.toBeNull();
    await lazy;
    expect(fetchCalls()).toBe(2);
  });

  it('rejects the lazy promise when the load it started fails', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('down'));
    const landed = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    resolveFontVariant('inter', 400, 'normal');
    await expect(landed).rejects.toThrow('weasel registerFont');
    expect(isFontPending('inter')).toBe(false);
  });

  it('is cleared by the reset seam', () => {
    void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    _resetFontRegistryForTests();
    expect(isFontPending('inter')).toBe(false);
    expect(listAtlasFonts()).toEqual([]);
  });
});

describe('warmFonts', () => {
  const urls = () => (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);

  it('loads every lazily declared face with no text asking, and resolves once they land', async () => {
    void registerFont('inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
    void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
    void registerFont('mono', {}, '/m.json', '/m.png', { lazy: true });

    await warmFonts();
    expect(urls()).toEqual(['/r.json', '/r.png', '/b.json', '/b.png', '/m.json', '/m.png']);
    expect(getAtlasFont('inter', 700, 'normal')).not.toBeNull();
    expect(getAtlasFont('mono')).not.toBeNull();
    expect(isFontPending('inter')).toBe(false);
  });

  it('loads only the families named', async () => {
    void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    void registerFont('mono', {}, '/m.json', '/m.png', { lazy: true });
    await warmFonts(['mono']);
    expect(urls()).toEqual(['/m.json', '/m.png']);
    expect(isFontPending('inter')).toBe(true);
  });

  it('joins a fetch already running rather than starting another', async () => {
    const eager = registerFont('inter', {}, '/i.json', '/i.png');
    let warmed = false;
    const warm = warmFonts(['inter']).then(() => { warmed = true; });
    expect(warmed).toBe(false);
    await Promise.all([eager, warm]);
    expect(warmed).toBe(true);
    expect(urls()).toEqual(['/i.json', '/i.png']);
  });

  it('counts a registered family as loaded', async () => {
    await registerFont('inter', {}, '/i.json', '/i.png');
    await warmFonts(['inter']);
    expect(urls()).toHaveLength(2);
  });

  it('rejects for a family that was never registered', async () => {
    await expect(warmFonts(['nope'])).rejects.toThrow('weasel warmFonts: "nope"');
  });

  it('rejects when a load fails', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('down'));
    const lazy = registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
    lazy.catch(() => {});
    await expect(warmFonts()).rejects.toThrow('weasel registerFont');
  });

  it('rejects for a family whose load already failed, until the variant is registered again', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('down'));
    await registerFont('inter', {}, '/i.json', '/i.png').catch(() => {});
    await expect(warmFonts(['inter'])).rejects.toThrow('weasel registerFont');
    await registerFont('inter', {}, '/i.json', '/i.png');
    await expect(warmFonts(['inter'])).resolves.toBeUndefined();
  });

  describe('given the variants a render sets text in', () => {
    beforeEach(() => {
      _resetFallbackForTests();
      _resetFontOutlinesForTests();
    });

    it('loads only the declared variant asked for', async () => {
      void registerFont('inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
      void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
      await warmFonts([{ family: 'inter', weight: 700 }]);
      expect(urls()).toEqual(['/b.json', '/b.png']);
    });

    it('loads the declared variant the chain lands on when none matches', async () => {
      void registerFont('inter', { weight: 400 }, '/r.json', '/r.png', { lazy: true });
      void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
      await warmFonts([{ family: 'inter', weight: 500, style: 'italic' }]);
      expect(urls()).toEqual(['/r.json', '/r.png']);
    });

    it('leaves the default family alone when the requested family draws in a face of its own', async () => {
      await registerFont('Display', { weight: 400, style: 'italic' }, '/d.json', '/d.png');
      void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
      await warmFonts([{ family: 'Display' }]);
      const r = resolveFontVariant('Display', 400, 'normal');
      expect(r.entry).not.toBeNull();
      expect(r.resolved.family).toBe('Display');
    });

    it('fetches nothing for a variant already registered', async () => {
      await registerFont('inter', {}, '/i.json', '/i.png');
      void registerFont('inter', { weight: 700 }, '/b.json', '/b.png', { lazy: true });
      await warmFonts([{ family: 'inter' }]);
      expect(urls()).toEqual(['/i.json', '/i.png']);
    });

    it('loads the family the substitute policy would draw an unregistered one in', async () => {
      void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
      void registerFont('mono', {}, '/m.json', '/m.png', { lazy: true });
      await warmFonts([{ family: 'Helvetica' }]);
      expect(urls()).toEqual(['/i.json', '/i.png']);
    });

    it('resolves for an unregistered family with nothing to substitute', async () => {
      setFontFallbackPolicy('none');
      void registerFont('inter', {}, '/i.json', '/i.png', { lazy: true });
      await expect(warmFonts([{ family: 'Helvetica' }])).resolves.toBeUndefined();
      expect(urls()).toEqual([]);
    });

    it('loads the outline face registered for the variant', async () => {
      const source = vi.fn(() => new ArrayBuffer(4));
      registerFontOutlines('serif', { weight: 700 }, source, { parser: () => Promise.reject(new Error('x')) });
      await warmFonts([{ family: 'serif', weight: 700 }]);
      expect(source).toHaveBeenCalledTimes(1);
    });

    it("loads a canvas family's own far atlas face where there is no canvas to rasterize into", async () => {
      _resetDynamicFontsForTests();
      const noContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      registerCanvasFont('Brand');
      void registerFont('Brand', { weight: 300 }, '/l.json', '/l.png', { lazy: true });
      await warmFonts([{ family: 'Brand', weight: 700 }]);
      expect(urls()).toEqual(['/l.json', '/l.png']);
      expect(resolveFontVariant('Brand', 700, 'normal').entry).not.toBeNull();
      noContext.mockRestore();
      _resetDynamicFontsForTests();
    });

    it("loads the family's far atlas face once its outline face fails", async () => {
      registerFontOutlines('serif', { weight: 700 }, () => new ArrayBuffer(4), {
        parser: () => Promise.reject(new Error('x')),
      });
      void registerFont('serif', { weight: 300 }, '/l.json', '/l.png', { lazy: true });
      await warmFonts([{ family: 'serif', weight: 700 }]);
      expect(urls()).toEqual(['/l.json', '/l.png']);
      expect(resolveFontVariant('serif', 700, 'normal').entry).not.toBeNull();
    });

    it('restores the near atlas when the exact outline fails', async () => {
      registerFontOutlines('serif', { style: 'italic' }, () => new ArrayBuffer(4), {
        parser: () => Promise.reject(new Error('invalid outline')),
      });
      void registerFont('serif', {}, '/near.json', '/near.png', { lazy: true });
      void registerFont('serif', { weight: 700, style: 'italic' }, '/far.json', '/far.png', { lazy: true });
      await warmFonts([{ family: 'serif', style: 'italic' }]);
      expect(urls()).toEqual(['/near.json', '/near.png']);
      expect(resolveFontVariant('serif', 400, 'italic')).toMatchObject({
        resolved: { weight: 400, style: 'normal' },
        synthetic: { italic: true },
      });
    });

    it('loads the outline that shapes the far atlas face', async () => {
      registerFontOutlines('serif', { weight: 700 }, interBytes);
      void registerFont('serif', { weight: 700 }, '/far.json', '/far.png', { lazy: true });
      await warmFonts([{ family: 'serif' }]);
      expect(outlineStatus('serif', 700)).toBe('ready');
    });

    it('rejects when a variant it needs fails to load', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('down'));
      registerFont('inter', {}, '/i.json', '/i.png', { lazy: true }).catch(() => {});
      await expect(warmFonts([{ family: 'inter' }])).rejects.toThrow('weasel registerFont');
    });
  });
});
