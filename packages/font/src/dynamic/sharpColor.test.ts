import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getDynamicFace, refreshCanvasFont, resetBakeBudget, PAGE_SIZE,
  _resetDynamicFontsForTests, __setGlyphRasterizerForTests,
} from './dynamicAtlas';
import { _getColorPagesForTests, _getSharpColorPagesForTests } from './dynamicPages';
import { sharperColorGlyph, MAX_SHARP_LEVEL } from './sharpColor';
import { BAKE_SIZE, type GlyphRasterizer } from './glyphRasterizer';
import { subscribeGlyphReady } from '../glyphReady';

/** A color glyph whose box scales with the size it is drawn at: 0.5em
 *  square plus a 2px pad, hung 2px left of the pen and 0.6em above the
 *  baseline. */
function fakeRasterizer(sizes: number[] = []): GlyphRasterizer {
  return {
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: () => ({ width: 20, height: 24, alpha: new Uint8ClampedArray(20 * 24).fill(255), left: -8, top: 26, advance: 22 }),
    rasterizeColor: (_family, _weight, _style, text, size = BAKE_SIZE) => {
      sizes.push(size);
      if (!text.startsWith('👍')) return null;
      const side = size / 2 + 4;
      return {
        width: side, height: side, rgba: new Uint8ClampedArray(side * side * 4).fill(200),
        left: -2, top: size * 0.6, advance: size,
      };
    },
  };
}

beforeEach(() => {
  vi.useRealTimers();
  _resetDynamicFontsForTests();
  __setGlyphRasterizerForTests(fakeRasterizer());
});

const thumb = () => getDynamicFace('Arial', 400, 'normal').requestCluster('👍')!;

describe('sharperColorGlyph', () => {
  it('has nothing sharper for a glyph drawn at or below its bake size', () => {
    expect(sharperColorGlyph(thumb(), 1)).toBeNull();
    expect(sharperColorGlyph(thumb(), 0.3)).toBeNull();
  });

  it('bakes the cluster again at the power of two above the size it is drawn at', () => {
    const sizes: number[] = [];
    __setGlyphRasterizerForTests(fakeRasterizer(sizes));
    const char = thumb();
    const sharp = sharperColorGlyph(char, 3)!;
    expect(sizes).toEqual([BAKE_SIZE, BAKE_SIZE * 4]);
    expect(sharp.level).toBe(2);
    const side = BAKE_SIZE * 2 + 4;
    expect(sharp.glyph).toMatchObject({ color: true, width: side, height: side, page: 0 });
    // Placed in the base bake's frame, in its texels: the same pen, a quarter the size.
    expect(sharp.glyph.xoffset).toBeCloseTo(-2 / 4);
    expect(sharp.glyph.yoffset).toBeCloseTo(char.yoffset);
    expect(_getSharpColorPagesForTests()).toHaveLength(1);
    expect(_getColorPagesForTests()).toHaveLength(1);
  });

  it('bakes each level once', () => {
    const sizes: number[] = [];
    __setGlyphRasterizerForTests(fakeRasterizer(sizes));
    const char = thumb();
    expect(sharperColorGlyph(char, 3)).toBe(sharperColorGlyph(char, 4));
    expect(sizes).toHaveLength(2);
  });

  it('stops at its largest level however far it is magnified', () => {
    expect(sharperColorGlyph(thumb(), 1000)!.level).toBe(MAX_SHARP_LEVEL);
  });

  it('serves the sharpest level already baked while a sharper one waits for its tick', async () => {
    vi.useFakeTimers();
    const char = thumb();
    const two = sharperColorGlyph(char, 2)!;
    resetBakeBudget(0);
    expect(sharperColorGlyph(char, 8)).toBe(two);
    await vi.runAllTimersAsync();
    expect(sharperColorGlyph(char, 8)!.level).toBe(3);
  });

  it('keeps serving a sharper level already baked while the one wanted on zooming out waits', async () => {
    vi.useFakeTimers();
    const char = thumb();
    const three = sharperColorGlyph(char, 8)!;
    expect(three.level).toBe(3);
    resetBakeBudget(0);
    expect(sharperColorGlyph(char, 3)).toBe(three);
    await vi.runAllTimersAsync();
    expect(sharperColorGlyph(char, 3)!.level).toBe(2);
  });

  it('caps both requested and already landed bakes using the filter footprint', () => {
    const char = thumb();
    expect(sharperColorGlyph(char, 8, 1, 16)?.level).toBe(3);
    expect(sharperColorGlyph(char, 8, 1, 1)?.level).toBe(1);
    expect(sharperColorGlyph(char, 8, 0.125, 16)).toBeNull();
    expect(sharperColorGlyph(char, 8, 1, 16)?.level).toBe(3);
  });

  it('asks for the next level down when the one wanted is larger than a page', () => {
    const sizes: number[] = [];
    __setGlyphRasterizerForTests({
      ...fakeRasterizer(),
      rasterizeColor: (_family, _weight, _style, _text, size = BAKE_SIZE) => {
        sizes.push(size);
        const width = size * 3, height = size;
        return { width, height, rgba: new Uint8ClampedArray(width * height * 4).fill(200), left: 0, top: size * 0.6, advance: size };
      },
    });
    const char = thumb();
    expect(BAKE_SIZE * 8 * 3).toBeGreaterThan(PAGE_SIZE);
    const sharp = sharperColorGlyph(char, 8)!;
    expect(sizes).toEqual([BAKE_SIZE, BAKE_SIZE * 8, BAKE_SIZE * 4]);
    expect(sharp.level).toBe(2);
    expect(sharperColorGlyph(char, 8)).toBe(sharp);
    expect(sizes).toHaveLength(3);
  });

  it('serves nothing sharper until any level has baked', () => {
    resetBakeBudget(1);
    const char = thumb();
    expect(sharperColorGlyph(char, 4)).toBeNull();
  });

  it('empties only its own pages when they fill, and the glyph keeps its base bake', async () => {
    vi.useFakeTimers();
    const face = getDynamicFace('Arial', 400, 'normal');
    // 196px squares: five to a 1024px row, twenty-five to a page.
    const clusters = Array.from({ length: 101 }, (_, i) => `👍${String.fromCodePoint(0xfe00 + (i % 16))}${'‍'.repeat(i)}`);
    resetBakeBudget(Infinity);
    for (const text of clusters) sharperColorGlyph(face.requestCluster(text)!, 8);
    const first = face.requestCluster(clusters[0])!;
    await vi.runAllTimersAsync();
    expect(first.page).toBe(0);
    expect(face.requestCluster(clusters[0])).toBe(first);
    expect(sharperColorGlyph(first, 8)?.level).toBe(3);
  });

  it('forgets its sharper bakes when the face is measured again', () => {
    const sizes: number[] = [];
    __setGlyphRasterizerForTests(fakeRasterizer(sizes));
    const before = thumb();
    expect(sharperColorGlyph(before, 4)).not.toBeNull();
    refreshCanvasFont('Arial');
    expect(sharperColorGlyph(before, 4)).toBeNull();
    expect(sharperColorGlyph(before, 2)).toBeNull();
    const after = thumb();
    expect(after).not.toBe(before);
    expect(sharperColorGlyph(after, 4)).not.toBeNull();
    expect(sizes).toEqual([BAKE_SIZE, BAKE_SIZE * 4, BAKE_SIZE, BAKE_SIZE * 4]);
  });
});

/** Base color bakes 8px square; every sharper one, and every field glyph, a whole page. */
function pageRasterizer(): GlyphRasterizer {
  const square = (side: number) => ({ width: side, height: side, left: 0, top: side, advance: side });
  return {
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: () => ({ ...square(PAGE_SIZE), alpha: new Uint8ClampedArray(PAGE_SIZE * PAGE_SIZE) }),
    rasterizeColor: (_family, _weight, _style, _text, size = BAKE_SIZE) => {
      const side = size === BAKE_SIZE ? 8 : PAGE_SIZE;
      return { ...square(side), rgba: new Uint8ClampedArray(side * side * 4) };
    },
  };
}

describe('full sharp pages', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __setGlyphRasterizerForTests(pageRasterizer());
    resetBakeBudget(Infinity);
  });

  it('bakes a sharper level that found no room while the pages refilled, once text asks for it after they settle', () => {
    const face = getDynamicFace('Arial', 400, 'normal');
    const chars = ['a', 'b', 'c', 'd', 'e'].map((text) => face.requestCluster(text)!);
    for (const char of chars) sharperColorGlyph(char, 2);
    vi.runAllTimers();
    resetBakeBudget(Infinity);
    for (const char of chars) sharperColorGlyph(char, 2);
    vi.runAllTimers();
    expect(sharperColorGlyph(chars[4], 2)).toBeNull();

    // The pages settle, and only the glyph that found no room stays on screen.
    resetBakeBudget(Infinity);
    resetBakeBudget(Infinity);
    sharperColorGlyph(chars[4], 2);
    vi.runAllTimers();
    expect(sharperColorGlyph(chars[4], 2)).toMatchObject({ level: 1, glyph: { page: 0 } });
  });

  it('is not emptied again by an emptying of its own that an emptying of every page overtook', () => {
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    const face = getDynamicFace('Arial', 400, 'normal');
    for (let cp = 65; cp < 70; cp++) face.requestGlyph(cp);
    const chars = ['a', 'b', 'c', 'd', 'e'].map((text) => face.requestCluster(text)!);
    for (const char of chars) sharperColorGlyph(char, 2);
    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
  });
});

describe('a sharper bake on its page', () => {
  it('holds the texels the rasterizer drew', () => {
    const sharp = sharperColorGlyph(thumb(), 2)!;
    const page = _getSharpColorPagesForTests()[0];
    const at = (sharp.glyph.y * PAGE_SIZE + sharp.glyph.x) * 4;
    expect([...page.data.subarray(at, at + 4)]).toEqual([200, 200, 200, 200]);
  });
});
