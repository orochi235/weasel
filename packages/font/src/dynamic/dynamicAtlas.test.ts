import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  registerCanvasFont, isCanvasFont, unregisterCanvasFont, getDynamicFace,
  autoEnrollCanvasFont, listCanvasFonts,
  _resetDynamicFontsForTests, __setGlyphRasterizerForTests,
  PAGE_SIZE, MAX_DYNAMIC_FACES, _getPagesForTests,
  resetBakeBudget, syncDynamicPageTexture,
} from './dynamicAtlas';
import { subscribeGlyphReady } from '../glyphReady';
import type { FontFallbackPolicy } from '../fallback';
import { setFontFallbackPolicy, _resetFallbackForTests } from '../fallback';
import { BAKE_SIZE, type GlyphRasterizer } from './glyphRasterizer';

const ALL_POLICIES: readonly FontFallbackPolicy[] = ['substitute', 'canvas', 'none'];

/** Deterministic fake: every glyph is a solid 20×24 box; space is blank. */
function fakeRasterizer(): GlyphRasterizer {
  return {
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: (_family, _weight, _style, cp) => {
      if (cp === 32) {
        return { width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 12 };
      }
      const w = 20, h = 24;
      return {
        width: w, height: h,
        alpha: new Uint8ClampedArray(w * h).fill(255),
        left: -8, top: 26, advance: 22,
      };
    },
  };
}

beforeEach(() => {
  _resetDynamicFontsForTests();
  // isCanvasFont reads the fallback policy, which is process-global module
  // state: a policy another test file left behind would change its answers.
  _resetFallbackForTests();
  __setGlyphRasterizerForTests(fakeRasterizer());
});
afterEach(() => vi.restoreAllMocks());

describe('canvas font registry', () => {
  it('register/is/unregister round-trips', () => {
    expect(isCanvasFont('Futura')).toBe(false);
    registerCanvasFont('Futura');
    expect(isCanvasFont('Futura')).toBe(true);
    unregisterCanvasFont('Futura');
    expect(isCanvasFont('Futura')).toBe(false);
  });
});

describe('listCanvasFonts enumerates what the dynamic tier will serve', () => {
  it('lists explicitly registered families with their provenance', () => {
    registerCanvasFont('Impact');
    registerCanvasFont('Georgia');
    expect(listCanvasFonts()).toEqual([
      { family: 'Georgia', enrollment: 'explicit' },
      { family: 'Impact', enrollment: 'explicit' },
    ]);
  });

  it('is empty before anything is enrolled', () => {
    expect(listCanvasFonts()).toEqual([]);
  });

  it('drops an unregistered family', () => {
    registerCanvasFont('Impact');
    unregisterCanvasFont('Impact');
    expect(listCanvasFonts()).toEqual([]);
  });

  it('reports service, not membership — same rule as isCanvasFont', () => {
    setFontFallbackPolicy('canvas');
    autoEnrollCanvasFont('Helvetica Neue');
    registerCanvasFont('Georgia');
    expect(listCanvasFonts()).toEqual([
      { family: 'Georgia', enrollment: 'explicit' },
      { family: 'Helvetica Neue', enrollment: 'auto' },
    ]);

    // The auto-enrolled one stops being served when the policy changes; the
    // explicit one outranks every policy.
    setFontFallbackPolicy('substitute');
    expect(listCanvasFonts()).toEqual([{ family: 'Georgia', enrollment: 'explicit' }]);
  });

  it('tells subscribers when the canvas policy enrolls a family, once, so a font menu lists it', async () => {
    setFontFallbackPolicy('canvas');
    await Promise.resolve();
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    autoEnrollCanvasFont('Helvetica Neue');
    autoEnrollCanvasFont('Helvetica Neue');
    expect(notified).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(notified).toHaveBeenCalledTimes(1);
    autoEnrollCanvasFont('Helvetica Neue');
    await Promise.resolve();
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it('agrees with isCanvasFont for every enrolled family', () => {
    setFontFallbackPolicy('canvas');
    autoEnrollCanvasFont('Helvetica Neue');
    registerCanvasFont('Georgia');
    for (const policy of ALL_POLICIES) {
      setFontFallbackPolicy(policy);
      const listed = listCanvasFonts().map((c) => c.family);
      for (const family of ['Helvetica Neue', 'Georgia']) {
        expect(listed.includes(family), `${family} under ${policy}`).toBe(isCanvasFont(family));
      }
    }
  });
});

describe('isCanvasFont answers "served right now", not "enrolled"', () => {
  it('reports an explicitly registered family under every policy', () => {
    registerCanvasFont('Futura');
    for (const policy of ALL_POLICIES) {
      setFontFallbackPolicy(policy);
      expect(isCanvasFont('Futura'), `policy ${policy}`).toBe(true);
    }
  });

  it('reports an auto-enrolled family only while the policy is canvas', () => {
    // Enrollment happens under 'canvas'; the family is only actually served
    // by the dynamic tier for as long as that policy stays in force.
    setFontFallbackPolicy('canvas');
    autoEnrollCanvasFont('Helvetica Neue');
    expect(isCanvasFont('Helvetica Neue')).toBe(true);

    setFontFallbackPolicy('substitute');
    expect(isCanvasFont('Helvetica Neue')).toBe(false);

    setFontFallbackPolicy('none');
    expect(isCanvasFont('Helvetica Neue')).toBe(false);

    // …and comes back when the policy does: the enrollment lapses, it is not
    // discarded.
    setFontFallbackPolicy('canvas');
    expect(isCanvasFont('Helvetica Neue')).toBe(true);
  });

  it('reports an auto-enrolled family promoted to explicit under every policy', () => {
    setFontFallbackPolicy('canvas');
    autoEnrollCanvasFont('Helvetica Neue');
    registerCanvasFont('Helvetica Neue');

    for (const policy of ALL_POLICIES) {
      setFontFallbackPolicy(policy);
      expect(isCanvasFont('Helvetica Neue'), `policy ${policy}`).toBe(true);
    }
  });

  it('reports false for a family that was never enrolled, even under canvas', () => {
    setFontFallbackPolicy('canvas');
    // The 'canvas' policy enrolls families lazily, on first miss. Answering
    // true for anything at all under this policy would make the query useless.
    expect(isCanvasFont('Never Asked For')).toBe(false);
  });
});

describe('getDynamicFace', () => {
  it('builds a BmFont-shaped face from canvas metrics', () => {
    const face = getDynamicFace('Futura', 400, 'normal');
    expect(face.font.info.size).toBe(BAKE_SIZE);
    expect(face.font.common.base).toBe(40);
    expect(face.font.common.lineHeight).toBe(48);
    expect(face.font.common.scaleW).toBe(PAGE_SIZE);
    expect(face.font.common.scaleH).toBe(PAGE_SIZE);
    expect(face.font.charMap.size).toBe(0);
  });

  it('draws a weight outside 1 to 1000 at the nearest end, and one that is not a number at 400', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const weights: number[] = [];
    const fake = fakeRasterizer();
    __setGlyphRasterizerForTests({
      ...fake,
      faceMetrics: (family, weight, style) => { weights.push(weight); return fake.faceMetrics(family, weight, style); },
    });
    expect(getDynamicFace('X', 1100, 'normal')).toBe(getDynamicFace('X', 1000, 'normal'));
    expect(getDynamicFace('X', 0, 'normal').weight).toBe(1);
    expect(getDynamicFace('X', NaN, 'normal')).toBe(getDynamicFace('X', 400, 'normal'));
    expect(weights).toEqual([1000, 1, 400]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('caches faces per (family, weight, style)', () => {
    const a = getDynamicFace('Futura', 400, 'normal');
    expect(getDynamicFace('Futura', 400, 'normal')).toBe(a);
    expect(getDynamicFace('Futura', 700, 'normal')).not.toBe(a);
  });
});

describe('requestGlyph', () => {
  it('measures and bakes a glyph synchronously', () => {
    const face = getDynamicFace('Futura', 400, 'normal');
    const ch = face.requestGlyph(65);
    expect(ch.xadvance).toBe(22);
    expect(ch.xoffset).toBe(-8);
    expect(ch.yoffset).toBe(40 - 26); // base − top
    expect(ch.width).toBe(20);
    expect(ch.height).toBe(24);
    expect(ch.page).toBe(0);
    expect(face.requestGlyph(65)).toBe(ch); // cached record
  });

  it('writes SDF bytes into the page and logs a patch', () => {
    const face = getDynamicFace('Futura', 400, 'normal');
    const ch = face.requestGlyph(65);
    const pages = _getPagesForTests();
    expect(pages.length).toBe(1);
    expect(pages[0].version).toBe(1);
    expect(pages[0].patches).toEqual([{ seq: 1, x: ch.x, y: ch.y, width: 20, height: 24 }]);
    // Solid-alpha input → interior of the glyph rect saturates high.
    const centerIdx = (ch.y + 12) * PAGE_SIZE + ch.x + 10;
    expect(pages[0].data[centerIdx]).toBeGreaterThan(200);
  });

  it('handles blank glyphs (space) without allocating atlas space', () => {
    const face = getDynamicFace('Futura', 400, 'normal');
    const ch = face.requestGlyph(32);
    expect(ch.xadvance).toBe(12);
    expect(ch.width).toBe(0);
    expect(ch.page).toBe(0); // marked done, never queued
    expect(_getPagesForTests().length).toBe(0);
  });

});

/** Every glyph fills a page, so four of them fill the atlas. */
function pageSizedGlyphs(): void {
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: () => ({
      width: PAGE_SIZE, height: PAGE_SIZE,
      alpha: new Uint8ClampedArray(PAGE_SIZE * PAGE_SIZE).fill(255),
      left: 0, top: 0, advance: PAGE_SIZE,
    }),
  });
}

describe('full pages', () => {
  beforeEach(() => { vi.useFakeTimers(); pageSizedGlyphs(); });
  afterEach(() => vi.useRealTimers());

  it('leaves the glyph that did not fit invisible for the frame that asked', () => {
    const face = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 4; i++) expect(face.requestGlyph(65 + i).page).toBe(i);
    const fifth = face.requestGlyph(70);
    expect(fifth.page).toBe(-1);
    expect(fifth.width).toBe(PAGE_SIZE); // so is its size
    expect(fifth.xadvance).toBe(PAGE_SIZE); // advance still valid
  });

  it('empties every page once the frame is over, and bakes what is asked for again', () => {
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    const face = getDynamicFace('Big', 400, 'normal');
    const other = getDynamicFace('Other', 400, 'normal');
    other.requestGlyph(65);
    for (let i = 0; i < 4; i++) face.requestGlyph(65 + i);
    expect(notified).not.toHaveBeenCalled();
    expect(face.font.charMap.size).toBe(4);

    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
    expect(face.font.charMap.size).toBe(0);
    expect(face.font.chars).toEqual([]);
    expect(other.font.charMap.size).toBe(0);
    expect(getDynamicFace('Big', 400, 'normal')).toBe(face);
    expect(face.requestGlyph(68).page).toBe(0);
  });

  it('uploads an emptied page whole, so no renderer keeps a stale glyph', () => {
    const face = getDynamicFace('Big', 400, 'normal');
    const calls: string[] = [];
    const ids = new Set<string>();
    const sink = {
      has: (id: string) => ids.has(id),
      upload: (id: string) => id,
      uploadR8: (id: string) => { ids.add(id); calls.push('full'); },
      subImageR8: (_id: string, x: number, y: number, w: number, h: number, data: Uint8Array) => {
        calls.push(`${x},${y} ${w}x${h} ${data[0]}`);
      },
      uploadRGBA: () => {},
      subImageRGBA: () => {},
    };
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    syncDynamicPageTexture(sink, 0);
    expect(calls).toEqual(['full']);

    vi.runAllTimers();
    syncDynamicPageTexture(sink, 0);
    expect(calls).toEqual(['full', `0,0 ${PAGE_SIZE}x${PAGE_SIZE} 0`]);
    expect(_getPagesForTests()[0].patches).toHaveLength(1);
  });

  it('does not empty the pages again while refilling them, however much is asked for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notified = vi.fn();
    const face = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    vi.runAllTimers();
    subscribeGlyphReady(notified);

    // The frame the emptying asked for lays out more than the pages hold.
    resetBakeBudget(Infinity);
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    vi.runAllTimers();
    expect(notified).not.toHaveBeenCalled();
    expect(face.font.charMap.size).toBe(5);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/more glyphs/);

    // That frame asked for glyphs, so the next is the first that asks for none.
    resetBakeBudget(Infinity);
    resetBakeBudget(Infinity);
    face.requestGlyph(90);
    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
    expect(face.font.charMap.size).toBe(0);
  });

  it('empties the settled pages for a glyph that found no room while they refilled, once text asks for it again', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notified = vi.fn();
    const face = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    vi.runAllTimers();
    resetBakeBudget(Infinity);
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    vi.runAllTimers();
    expect(face.requestGlyph(69).page).toBe(-1);
    subscribeGlyphReady(notified);

    // The text scrolls so only the glyph that found no room is on screen.
    resetBakeBudget(Infinity);
    resetBakeBudget(Infinity);
    face.requestGlyph(69);
    vi.runAllTimers();
    expect(notified).toHaveBeenCalledTimes(1);
    expect(face.requestGlyph(69).page).toBe(0);
  });

  it('empties the pages for such a glyph once, while text needs more than they hold', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notified = vi.fn();
    const face = getDynamicFace('Big', 400, 'normal');
    const frame = () => {
      resetBakeBudget(Infinity);
      for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
      vi.runAllTimers();
    };
    frame();
    frame();
    subscribeGlyphReady(notified);
    for (let i = 0; i < 6; i++) frame();
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it('keeps the pages refilling after an emptying a later tick ran, until a frame after it asks for nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notified = vi.fn();
    const face = getDynamicFace('Big', 400, 'normal');
    resetBakeBudget(0);
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    // A frame that asks for nothing while the bakes left over land, and one misses.
    resetBakeBudget(0);
    vi.runAllTimers();
    expect(face.font.charMap.size).toBe(0);
    subscribeGlyphReady(notified);

    resetBakeBudget(Infinity);
    for (let i = 0; i < 5; i++) face.requestGlyph(65 + i);
    vi.runAllTimers();
    expect(notified).not.toHaveBeenCalled();
    expect(face.font.charMap.size).toBe(5);
    expect(warn.mock.calls.at(-1)?.[0]).toMatch(/more glyphs/);
  });

  it('does not empty the pages for a glyph whose family is taken out before the emptying runs', () => {
    const notified = vi.fn();
    const kept = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 4; i++) kept.requestGlyph(65 + i);
    registerCanvasFont('Transient');
    const transient = getDynamicFace('Transient', 400, 'normal');
    expect(transient.requestGlyph(65).page).toBe(-1);
    unregisterCanvasFont('Transient');
    subscribeGlyphReady(notified);
    vi.runAllTimers();
    expect(kept.font.charMap.size).toBe(4);
    expect(kept.requestGlyph(65).page).toBe(0);
    expect(notified).not.toHaveBeenCalled();
  });

  it('empties the pages again for a later glyph once a cancelled emptying has passed', () => {
    const kept = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 4; i++) kept.requestGlyph(65 + i);
    registerCanvasFont('Transient');
    getDynamicFace('Transient', 400, 'normal').requestGlyph(65);
    unregisterCanvasFont('Transient');
    vi.runAllTimers();
    expect(kept.requestGlyph(69).page).toBe(-1);
    vi.runAllTimers();
    expect(kept.font.charMap.size).toBe(0);
  });

  it('does not empty the pages for a glyph no page could hold', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: (_f, _w, _s, cp) => {
        const side = cp === 66 ? PAGE_SIZE + 1 : 8;
        return { width: side, height: side, alpha: new Uint8ClampedArray(side * side), left: 0, top: 0, advance: side };
      },
    });
    const face = getDynamicFace('Big', 400, 'normal');
    face.requestGlyph(65);
    expect(face.requestGlyph(66).page).toBe(-1);
    vi.runAllTimers();
    expect(face.font.charMap.size).toBe(2);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('how many faces it keeps', () => {
  it('retires the oldest face past its cap, so fractional weights cannot grow it without end', () => {
    const first = getDynamicFace('Tween', 400, 'normal');
    first.requestGlyph(65);
    for (let i = 1; i <= MAX_DYNAMIC_FACES; i++) getDynamicFace('Tween', 400 + i / 100, 'normal');
    expect(getDynamicFace('Tween', 401, 'normal')).toBe(getDynamicFace('Tween', 401, 'normal'));
    expect(first.font.charMap.size).toBe(0);
    // Asked for again, the face still held comes back rather than a second one.
    expect(getDynamicFace('Tween', 400, 'normal')).toBe(first);
  });

  it('retires the face used longest ago, not the one made first', () => {
    const ui = getDynamicFace('UI', 400, 'normal');
    const second = getDynamicFace('Tween', 400, 'normal');
    ui.requestGlyph(65);
    second.requestGlyph(65);
    for (let i = 1; i <= MAX_DYNAMIC_FACES - 2; i++) getDynamicFace('Tween', 400 + i / 100, 'normal');
    expect(getDynamicFace('UI', 400, 'normal')).toBe(ui);
    getDynamicFace('Tween', 500, 'normal');
    expect(ui.font.charMap.size).toBe(1);
    expect(second.font.charMap.size).toBe(0);
  });

  it('keeps more faces in use than its cap working across passes, telling no subscriber', async () => {
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    const pass = () => {
      for (let i = 0; i <= MAX_DYNAMIC_FACES; i++) getDynamicFace('Catalog', 100 + i, 'normal').requestGlyph(65);
    };
    pass();
    pass();
    await Promise.resolve();
    await Promise.resolve();
    expect(notified).not.toHaveBeenCalled();
  });

  it('never hands out a rect from before an emptying of the pages to a face held past its eviction', () => {
    vi.useFakeTimers();
    try {
      pageSizedGlyphs();
      const held = getDynamicFace('Held', 400, 'normal');
      const before = held.requestGlyph(65);
      expect(before.page).toBe(0);
      for (let i = 0; i < MAX_DYNAMIC_FACES; i++) getDynamicFace('Other', 100 + i, 'normal');
      const filler = getDynamicFace('Filler', 400, 'normal');
      for (let i = 0; i < 4; i++) filler.requestGlyph(65 + i);
      vi.runAllTimers();
      const after = held.requestGlyph(65);
      expect(after).not.toBe(before);
      expect(getDynamicFace('Held', 400, 'normal')).toBe(held);
      resetBakeBudget(Infinity);
      expect(held.requestGlyph(66).page).toBeGreaterThanOrEqual(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('measures again a glyph that was waiting to bake when its face was evicted', () => {
    vi.useFakeTimers();
    try {
      const held = getDynamicFace('Held', 400, 'normal');
      resetBakeBudget(0);
      const waiting = held.requestGlyph(65);
      for (let i = 0; i < MAX_DYNAMIC_FACES; i++) getDynamicFace('Other', 100 + i, 'normal');
      vi.runAllTimers();
      expect(waiting.page).toBe(-1);
      resetBakeBudget(Infinity);
      expect(held.requestGlyph(65).page).toBeGreaterThanOrEqual(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a family the canvas policy enrolled', () => {
  /** What resolving a family under the `'canvas'` policy does. */
  const resolveAuto = (family: string) => {
    const face = getDynamicFace(family, 400, 'normal');
    autoEnrollCanvasFont(family);
    return face;
  };

  it('is enrolled no longer once its last face leaves the cache, so a font field typed into stays bounded', () => {
    setFontFallbackPolicy('canvas');
    registerCanvasFont('Kept');
    getDynamicFace('Kept', 400, 'normal');
    for (let i = 0; i < MAX_DYNAMIC_FACES + 40; i++) resolveAuto(`Typed ${i}`);
    const listed = listCanvasFonts();
    expect(listed.length).toBeLessThanOrEqual(MAX_DYNAMIC_FACES + 1);
    expect(listed.some((f) => f.family === 'Typed 0')).toBe(false);
    expect(listed.some((f) => f.family === `Typed ${MAX_DYNAMIC_FACES + 39}`)).toBe(true);
    expect(isCanvasFont('Kept')).toBe(true);
  });

  it('says so once the code running now returns', async () => {
    setFontFallbackPolicy('canvas');
    for (let i = 0; i < MAX_DYNAMIC_FACES; i++) resolveAuto(`Typed ${i}`);
    await Promise.resolve();
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    getDynamicFace('Other', 400, 'normal');
    expect(notified).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it('is enrolled again when a face of it still held comes back', () => {
    setFontFallbackPolicy('canvas');
    const held = resolveAuto('Typed');
    for (let i = 0; i < MAX_DYNAMIC_FACES; i++) getDynamicFace('Other', 100 + i, 'normal');
    expect(isCanvasFont('Typed')).toBe(false);
    held.requestGlyph(65);
    expect(listCanvasFonts()).toContainEqual({ family: 'Typed', enrollment: 'auto' });
  });
});

describe('the test reset', () => {
  it('cancels an emptying still waiting, and forgets what each texture cache was sent', async () => {
    pageSizedGlyphs();
    const big = getDynamicFace('Big', 400, 'normal');
    for (let i = 0; i < 5; i++) big.requestGlyph(65 + i);
    const patches: string[] = [];
    const ids = new Set<string>();
    const sink = {
      has: (id: string) => ids.has(id),
      upload: (id: string) => id,
      uploadR8: (id: string) => { ids.add(id); },
      subImageR8: (_id: string, x: number, y: number) => { patches.push(`${x},${y}`); },
      uploadRGBA: () => {},
      subImageRGBA: () => {},
    };
    syncDynamicPageTexture(sink, 0);

    _resetDynamicFontsForTests();
    __setGlyphRasterizerForTests(fakeRasterizer());
    const face = getDynamicFace('Small', 400, 'normal');
    const glyph = face.requestGlyph(65);
    syncDynamicPageTexture(sink, 0);
    expect(patches).toEqual(['0,0']);
    await new Promise<void>((r) => { setTimeout(r, 0); });
    expect(face.font.charMap.get(65)).toBe(glyph);
    expect(glyph.page).toBe(0);
  });
});

describe('unregisterCanvasFont', () => {
  it('drops the family faces and leaves their glyphs in the pages until those fill', () => {
    registerCanvasFont('Futura');
    const face = getDynamicFace('Futura', 400, 'normal');
    face.requestGlyph(65);
    unregisterCanvasFont('Futura');
    expect(getDynamicFace('Futura', 400, 'normal')).not.toBe(face);
    expect(_getPagesForTests().length).toBe(1);
  });

  it('keeps a face held past its family\'s removal from handing out its old rects', () => {
    vi.useFakeTimers();
    try {
      pageSizedGlyphs();
      registerCanvasFont('Futura');
      const held = getDynamicFace('Futura', 400, 'normal');
      const before = held.requestGlyph(65);
      unregisterCanvasFont('Futura');
      const filler = getDynamicFace('Filler', 400, 'normal');
      for (let i = 0; i < 4; i++) filler.requestGlyph(65 + i);
      vi.runAllTimers();
      const after = held.requestGlyph(65);
      expect(after).not.toBe(before);
      expect(after.page).toBe(-1);
      expect(after.xadvance).toBe(PAGE_SIZE);
      // Enrolled again, the face held comes back and bakes.
      registerCanvasFont('Futura');
      resetBakeBudget(Infinity);
      expect(held.requestGlyph(65).page).toBeGreaterThanOrEqual(0);
      expect(getDynamicFace('Futura', 400, 'normal')).toBe(held);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not bake a glyph of the family that was still waiting', () => {
    vi.useFakeTimers();
    try {
      registerCanvasFont('Futura');
      resetBakeBudget(0);
      getDynamicFace('Futura', 400, 'normal').requestGlyph(65);
      unregisterCanvasFont('Futura');
      vi.runAllTimers();
      expect(_getPagesForTests()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('bake budget and overflow queue', () => {
  it('bakes N within budget now, K after the deferred flush, and notifies', () => {
    vi.useFakeTimers();
    try {
      const notified = vi.fn();
      const unsub = subscribeGlyphReady(notified);
      resetBakeBudget(2);
      const face = getDynamicFace('Futura', 400, 'normal');
      const chars = [65, 66, 67, 68, 69].map((cp) => face.requestGlyph(cp));

      // N=2 baked synchronously, K=3 queued.
      expect(chars.filter((c) => c.page >= 0).length).toBe(2);
      expect(chars.filter((c) => c.page === -1).length).toBe(3);
      // Advances are valid immediately even for queued glyphs.
      for (const c of chars) expect(c.xadvance).toBe(22);
      expect(notified).not.toHaveBeenCalled();

      vi.runAllTimers();
      expect(chars.every((c) => c.page >= 0)).toBe(true);
      expect(notified).toHaveBeenCalled();
      unsub();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Infinity budget never defers (headless print path)', () => {
    vi.useFakeTimers();
    try {
      resetBakeBudget(Infinity);
      const face = getDynamicFace('Futura', 400, 'normal');
      const chars: number[] = [];
      for (let cp = 33; cp < 33 + 50; cp++) chars.push(face.requestGlyph(cp).page);
      expect(chars.every((p) => p >= 0)).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('unsubscribe stops notifications', () => {
    vi.useFakeTimers();
    try {
      const notified = vi.fn();
      const unsub = subscribeGlyphReady(notified);
      unsub();
      resetBakeBudget(0);
      getDynamicFace('Futura', 400, 'normal').requestGlyph(65);
      vi.runAllTimers();
      expect(notified).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
