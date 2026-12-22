/**
 * `textClusters` against the bundled Inter subset, the face `textToPath.test.ts`
 * reads, so kerning and the x-height are a real font's.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registerFontOutlines, loadFontOutlines, type FaceEmbedding, type OutlineFace } from '@weasel-js/font';
import {
  _resetFontRegistryForTests, _resetFontOutlinesForTests, _resetDynamicFontsForTests, __setGlyphRasterizerForTests,
} from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { bidi } from '@weasel-js/bidi';
import { boundsOfPath } from '@weasel-js/geom';
import { layoutTextPose, registerBidi, registerShaper } from '@weasel-js/text';
import { textClusters, type TextCluster } from './textClusters';
import { textToPath, textToPathsByPaint, TextOutlinesError, type TextOutlineSource } from './textToPath';

const INTER = resolve(import.meta.dirname, '../../../assets/fonts/inter');

function ttf(): ArrayBuffer {
  return new Uint8Array(readFileSync(`${INTER}/inter.ttf`)).buffer;
}

const INK = { paint: { kind: 'solid', color: '#000' } } as const;
const BLUE = { kind: 'solid', color: '#00f' } as const;

const text = (s: string, family = 'outline-inter'): TextOutlineSource => ({
  text: s, style: { fontFamily: family, fontSize: 100 }, fill: INK,
});

function lineWidth(src: TextOutlineSource): number {
  const { laid } = layoutTextPose({ x: 0, y: 0, width: 1e6, height: 0, text: src.text, style: src.style, fill: INK });
  return laid.lines[0].x1 - laid.lines[0].x0;
}

function inkBounds(c: TextCluster) {
  return c.paths.map((p) => boundsOfPath(p.path));
}

/** A face with a narrow alef and a bar for every other code point. */
const ALL: OutlineFace = {
  unitsPerEm: 1000,
  ascender: 0.8,
  advanceOf: (cp) => (cp === 0x5d0 ? 0.3 : 0.6),
  kernOf: () => 0,
  glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
};

async function registerAll(): Promise<void> {
  registerFontOutlines('all', {}, new ArrayBuffer(4), { parser: () => ALL });
  await loadFontOutlines('all');
}

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
  registerFontOutlines('outline-inter', {}, ttf());
  await loadFontOutlines('outline-inter');
});
afterEach(() => { registerBidi(null); });

describe('textClusters', () => {
  it('one cluster per grapheme, advances summing to the line', () => {
    const src = text('AVA');
    const cs = textClusters(src);
    expect(cs).toHaveLength(3);
    for (let i = 0; i + 1 < cs.length; i++) {
      expect(cs[i + 1].x).toBeGreaterThan(cs[i].x);
      expect(cs[i + 1].x).toBeCloseTo(cs[i].x + cs[i].advance, 6);
    }
    const sum = cs.reduce((s, c) => s + c.advance, 0);
    expect(sum).toBeCloseTo(lineWidth(src), 6);
    const [lone] = textClusters(text('A'));
    expect(cs[0].advance).not.toBeCloseTo(lone.advance, 3);
  });

  it('a combining mark stays with its base', async () => {
    // The Inter subset has no combining marks.
    await registerAll();
    expect(textClusters(text('e\u0301x', 'all'))).toHaveLength(2);
  });

  it('a ligature over two letters is one cluster, its outline placed whole', async () => {
    const sfnt = new ArrayBuffer(8);
    registerFontOutlines('lig', {}, new ArrayBuffer(4), {
      parser: () => ({ ...ALL, embedding: () => ({ sfnt } as unknown as FaceEmbedding) }),
    });
    await loadFontOutlines('lig');
    const unregister = registerShaper({
      shape: () => [{ gid: 7, cluster: 0, advance: 1, dx: 0, dy: 0, rtl: false }],
      glyphD: (_face, _gid, dx = 0, dy = 0) => `M${dx} ${dy}L${dx + 0.9} ${dy}L${dx + 0.9} ${dy - 0.5}Z`,
      hasFeature: () => false,
    });
    try {
      const cs = textClusters(text('fi', 'lig'));
      expect(cs).toHaveLength(1);
      expect(cs[0]!.advance).toBeCloseTo(100, 6);
      const [b] = inkBounds(cs[0]!);
      expect([b!.x, b!.width]).toEqual([expect.closeTo(0, 6), expect.closeTo(90, 6)]);
    } finally {
      unregister();
    }
  });

  it('a space is a cluster with no paths', () => {
    const cs = textClusters(text('a b'));
    expect(cs).toHaveLength(3);
    expect(cs[1].paths).toEqual([]);
    expect(cs[1].advance).toBeGreaterThan(0);
  });

  it('glyphs sit on the baseline at the slot\'s left', () => {
    const cs = textClusters(text('Hx'));
    for (const c of cs) {
      expect(c.paths.length).toBeGreaterThan(0);
      for (const b of inkBounds(c)) {
        expect(b.x).toBeGreaterThanOrEqual(-1);
        expect(b.x + b.width).toBeLessThanOrEqual(c.advance + 1);
      }
    }
    const [x] = inkBounds(cs[1]);
    expect(x.y + x.height).toBeCloseTo(0, 1);
    expect(cs[1].paths[0].fill).toEqual(INK);
  });

  it('puts the middle at half the face\'s x-height', () => {
    const [c] = textClusters(text('x'));
    const [b] = inkBounds(c);
    // Inter's x of ~0.55 em, measured against its own ink.
    expect(c.middle).toBeCloseTo(b.height / 2, 0);
  });

  it('only the first line', () => {
    expect(textClusters(text('ab\ncd'))).toHaveLength(2);
  });

  it('needs no outlines for the lines it drops', () => {
    const src: TextOutlineSource = { ...text('ab\ncd'), runs: [{ text: 'ab\n' }, { text: 'cd', fontFamily: 'nowhere' }] };
    expect(textClusters(src)).toHaveLength(2);
  });

  it('right-to-left text comes in visual order', async () => {
    await registerAll();
    registerBidi(bidi);
    // Logically alef, bet, gimel: alef, the narrow one, lands at the right.
    const cs = textClusters(text('אבג', 'all'));
    expect(cs).toHaveLength(3);
    expect(cs[0].x).toBeLessThan(cs[1].x);
    expect(cs[1].x).toBeLessThan(cs[2].x);
    expect(cs[2].advance).toBeCloseTo(30, 6);
    expect(cs[0].advance).toBeCloseTo(60, 6);
  });

  it('opens a right-to-left slot at its first glyph\'s pen, its tracking in its own advance', async () => {
    registerFontOutlines('marks', {}, new ArrayBuffer(4), {
      parser: () => ({ ...ALL, advanceOf: (cp: number) => (cp >= 0x591 && cp <= 0x5c7 ? 0 : 0.6) }),
    });
    await loadFontOutlines('marks');
    registerBidi(bidi);
    // Alef with a qamats, then bet: the mark closes alef's cluster, so it takes the tracking.
    const cs = textClusters({ text: '\u05d0\u05b8\u05d1', style: { fontFamily: 'marks', fontSize: 100, letterSpacing: -10 }, fill: INK });
    expect(cs).toHaveLength(2);
    expect(cs.map((c) => c.advance)).toEqual([expect.closeTo(50, 6), expect.closeTo(50, 6)]);
    expect(cs[1]!.x - cs[0]!.x).toBeCloseTo(50, 6);
  });

  it('lays out again once a bidi engine is registered', async () => {
    await registerAll();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const src = text('אבג', 'all');
    expect(textClusters(src)[0].advance).toBeCloseTo(30, 6);
    registerBidi(bidi);
    expect(textClusters(src)[0].advance).toBeCloseTo(60, 6);
  });

  it('a color glyph keeps its slot and paints nothing', () => {
    _resetDynamicFontsForTests();
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 22 }),
      rasterizeColor: () => ({
        width: 60, height: 60, rgba: new Uint8ClampedArray(60 * 60 * 4).fill(255), left: -6, top: 50, advance: 48,
      }),
    });
    try {
      const cs = textClusters(text('H\u{1F600}'));
      expect(cs).toHaveLength(2);
      expect(cs[1].paths).toEqual([]);
      expect(cs[1].advance).toBeGreaterThan(0);
    } finally {
      _resetDynamicFontsForTests();
    }
  });

  it('a multi-code-point color cluster paints none of its code points', () => {
    _resetDynamicFontsForTests();
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 22 }),
      rasterizeColor: () => ({
        width: 60, height: 60, rgba: new Uint8ClampedArray(60 * 60 * 4).fill(255), left: -6, top: 50, advance: 48,
      }),
    });
    try {
      // Keycap one: the color glyph sits on U+20E3, and the face has a '1'.
      const cs = textClusters(text('H1\uFE0F\u20E3'));
      expect(cs).toHaveLength(2);
      expect(cs[1].paths).toEqual([]);
      expect(cs[1].advance).toBeGreaterThan(0);
    } finally {
      _resetDynamicFontsForTests();
    }
  });

  it('a glyph a fallback face with no outlines draws keeps its slot and paints nothing', () => {
    _resetDynamicFontsForTests();
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({
        width: 20, height: 20, alpha: new Uint8ClampedArray(20 * 20).fill(255), left: 0, top: 20, advance: 22,
      }),
    });
    try {
      // The Inter subset has no arrow, so the system fallback rasterizes it.
      const src = text('H→H');
      expect(() => textToPath(src, { x: 0, y: 0, width: 1e6, height: 0 })).toThrow(TextOutlinesError);
      const cs = textClusters(src);
      expect(cs).toHaveLength(3);
      expect(cs[1].paths).toEqual([]);
      expect(cs[1].advance).toBeGreaterThan(0);
      expect(cs[0].paths).toHaveLength(1);
      expect(cs[2].paths).toHaveLength(1);
    } finally {
      _resetDynamicFontsForTests();
    }
  });

  it('lays out at the given width, so a wrapping style keeps its first wrapped line', () => {
    const src: TextOutlineSource = {
      text: 'ab cd', style: { fontFamily: 'outline-inter', fontSize: 100, wrap: true }, fill: INK,
    };
    expect(textClusters(src)).toHaveLength(5);
    const narrow = textClusters(src, { width: 150 });
    expect(narrow.map((c) => c.paths.length > 0)).toEqual([true, true, false]);
  });

  it('places each slot from the box\'s left, as the line is aligned', () => {
    const src: TextOutlineSource = { text: 'AB', style: { fontFamily: 'outline-inter', fontSize: 100, align: 'right' }, fill: INK };
    const cs = textClusters(src, { width: 1000 });
    expect(cs[0]!.x).toBeCloseTo(1000 - lineWidth(text('AB')), 6);
    expect(cs[1]!.x).toBeCloseTo(cs[0]!.x + cs[0]!.advance, 6);
  });

  it('shrinks a fitted node to its box, and only by its width when given no height', () => {
    const src: TextOutlineSource = {
      text: 'ab', style: { fontFamily: 'outline-inter', fontSize: 100 }, fit: 'shrink', fill: INK,
    };
    const whole = textClusters({ ...src, fit: 'none' }).reduce((sum, c) => sum + c.advance, 0);
    const unbounded = textClusters(src, { width: 1e6 }).reduce((sum, c) => sum + c.advance, 0);
    expect(unbounded).toBeCloseTo(whole, 6);
    const short = textClusters(src, { width: 1e6, height: 60 }).reduce((sum, c) => sum + c.advance, 0);
    expect(short).toBeGreaterThan(whole * 0.2);
    expect(short).toBeLessThan(whole * 0.9);
  });

  it('sizes a small capital and its middle by the glyph\'s own size', () => {
    const style = { fontFamily: 'outline-inter', fontSize: 100, fontVariantCaps: 'small-caps' as const };
    const [big, small] = textClusters({ text: 'Xx', style, fill: INK });
    const ratio = small.middle / big.middle;
    expect(ratio).toBeLessThan(0.95);
    const h = (c: TextCluster) => inkBounds(c)[0].height;
    expect(h(small) / h(big)).toBeCloseTo(ratio, 2);
  });

  it('keeps a run\'s baseline shift in its ink', () => {
    const [x] = textClusters({
      text: 'x', runs: [{ text: 'x', baselineShift: 0.2 }],
      style: { fontFamily: 'outline-inter', fontSize: 100 }, fill: INK,
    });
    const [b] = inkBounds(x);
    expect(b.y + b.height).toBeCloseTo(-20, 1);
    const [plain] = textClusters(text('x'));
    expect(x.middle).toBeCloseTo(plain.middle + 20, 6);
  });

  it('carries each decoration rule across the slots it covers, on the baseline the outlines sit on', () => {
    const style = { fontFamily: 'outline-inter', fontSize: 100 };
    const cs = textClusters({
      text: 'ab c', style, fill: INK,
      runs: [{ text: 'ab ', underline: true, strikethrough: true }, { text: 'c' }],
    });
    expect(cs.map((c) => c.rules.map((r) => r.kind))).toEqual([
      ['underline', 'strikethrough'], ['underline', 'strikethrough'], ['underline', 'strikethrough'], [],
    ]);
    for (const c of cs.slice(0, 3)) {
      const [under, strike] = c.rules;
      expect([under!.x0, under!.x1]).toEqual([0, expect.closeTo(c.advance, 6)]);
      expect(under!.y0).toBeGreaterThan(0);
      expect(under!.y1).toBeGreaterThan(under!.y0);
      expect(strike!.y1).toBeLessThan(0);
      expect(under!.fill).toEqual(INK);
      expect(under!.y0).toBe(cs[0]!.rules[0]!.y0);
    }
    // A blue underlined space between two Hs paints the rule alone, where the flat outline draws it;
    // an H stands on the baseline.
    const box = { x: 0, y: 0, width: 1e6, height: 0 };
    const spaced: TextOutlineSource = {
      text: 'H H', style, fill: INK,
      runs: [{ text: 'H' }, { text: ' ', underline: true, fill: { paint: BLUE } }, { text: 'H' }],
    };
    const blue = textToPathsByPaint(spaced, box).find((p) => p.fill?.paint === BLUE)!;
    const rule = boundsOfPath(blue.path);
    const h = boundsOfPath(textToPath({ text: 'H', style, fill: INK }, box));
    const baseline = h.y + h.height;
    const space = textClusters(spaced)[1]!;
    expect([space.rules[0]!.y0, space.rules[0]!.y1])
      .toEqual([expect.closeTo(rule.y - baseline, 3), expect.closeTo(rule.y + rule.height - baseline, 3)]);
  });

  it('cuts a rule once across slots that tracking sets back over each other', async () => {
    registerFontOutlines('steps', {}, new ArrayBuffer(4), {
      parser: () => ({ ...ALL, advanceOf: (cp: number) => (cp === 97 ? 0.1 : cp === 98 ? 0.02 : 0.12) }),
    });
    await loadFontOutlines('steps');
    // Advances 10, 2, and 12 at tracking -5: slots 0→5, 5→2, and 2→9 under one 0→9 underline.
    const cs = textClusters({
      text: 'abc', style: { fontFamily: 'steps', fontSize: 100, letterSpacing: -5, underline: true }, fill: INK,
    });
    const pieces = cs.flatMap((c) => c.rules.map((r) => [c.x + r.x0, c.x + r.x1] as const)).sort((p, q) => p[0] - q[0]);
    for (let i = 1; i < pieces.length; i++) expect(pieces[i]![0]).toBeGreaterThanOrEqual(pieces[i - 1]![1] - 1e-9);
    expect(pieces.reduce((sum, [a, b]) => sum + b - a, 0)).toBeCloseTo(9, 6);
  });

  it('keeps rule ink left of all earlier forward slots', async () => {
    registerFontOutlines('backtracking', {}, new ArrayBuffer(4), {
      parser: () => ({ ...ALL, advanceOf: () => 0.1 }),
    });
    await loadFontOutlines('backtracking');
    const cs = textClusters({
      text: 'abc', style: { fontFamily: 'backtracking', fontSize: 100 }, fill: INK,
      runs: [{ text: 'a', letterSpacing: -2 }, { text: 'b', letterSpacing: -22 }, { text: 'c', underline: true }],
    });
    expect(cs.map(({ x, advance }) => [x, advance])).toEqual([[0, 8], [8, -12], [-4, 10]]);
    expect(cs.map(({ rules }) => rules.map(({ x0, x1 }) => [x0, x1]))).toEqual([[[0, 6]], [], [[0, 4]]]);
  });

  it('fills a rule alone, and draws none for an unfilled run', () => {
    const stroke = { width: 2, paint: BLUE };
    const style = { fontFamily: 'outline-inter', fontSize: 100, underline: true };
    const [a] = textClusters({ text: 'a', style, fill: INK, stroke });
    expect(a!.rules).toHaveLength(1);
    expect(a!.rules[0]!.fill).toEqual(INK);
    expect(a!.rules[0]!.stroke).toBeUndefined();
    expect(a!.paths[0]!.stroke).toEqual(stroke);
    const [bare] = textClusters({ text: 'a', style, fill: null, stroke });
    expect(bare!.rules).toEqual([]);
  });

  it('names itself in the errors it throws', () => {
    expect(() => textClusters(text('H', 'nowhere'))).toThrow(/^textClusters: /);
  });

  it('throws as textToPath does for a face with no outlines', () => {
    expect(() => textClusters(text('H', 'nowhere'))).toThrow(TextOutlinesError);
  });

  it('hands back the same clusters for the same data, width and scale', () => {
    const src = text('AVA');
    const first = textClusters(src, { width: 500 });
    expect(textClusters(src, { width: 500 })).toBe(first);
    expect(textClusters(src, { width: 500, scale: 1 })).toBe(first);
  });

  it('lays out again for another width, scale or data object', () => {
    const src = text('AVA');
    const first = textClusters(src, { width: 500 });
    expect(textClusters(src, { width: 600 })).not.toBe(first);
    expect(textClusters(src, { width: 600, scale: 2 })).not.toBe(first);
    expect(textClusters({ ...src }, { width: 600, scale: 2 })).not.toBe(first);
    expect(textClusters(src, { width: 500, height: 80 })).not.toBe(first);
  });

  it('lays out again once a face changes', async () => {
    const src = text('AVA');
    const first = textClusters(src);
    await registerAll();
    const again = textClusters(src);
    expect(again).not.toBe(first);
    expect(again).toEqual(first);
  });

  it('remembers no throw, so a face that lands is read', async () => {
    const src = text('ab', 'all');
    expect(() => textClusters(src)).toThrow(TextOutlinesError);
    await registerAll();
    expect(textClusters(src)).toHaveLength(2);
  });
});
