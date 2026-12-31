/**
 * `textEffectItems`: a text node's grapheme clusters as the items a path
 * effect lays, against a face whose glyphs are plain bars.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerFontOutlines, loadFontOutlines, faceGeneration, type OutlineFace } from '@weasel-js/font';
import { _resetFontRegistryForTests, _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { boundsOfPath, type PathInWorldPose } from '@weasel-js/geom';
import { loadTextOutlines, type TextOutlineSource } from '@weasel-js/text';
import { textEffectItems } from './textItems';
import { TEXT_PAINTER } from './textPainter';
import { withOutsideReads } from 'core/scene/derived/outsideReads';

vi.mock('@weasel-js/text', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/text')>();
  return { ...real, loadTextOutlines: vi.fn(real.loadTextOutlines) };
});

/** Every code point a 0.6 em bar, half an em tall. */
const BARS: OutlineFace = {
  unitsPerEm: 1000,
  ascender: 0.8,
  advanceOf: () => 0.6,
  kernOf: () => 0,
  glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
};

const INK = { paint: { kind: 'solid', color: '#000' } } as const;
const text = (s: string, family = 'bars'): TextOutlineSource => ({
  text: s, style: { fontFamily: family, fontSize: 100 }, fill: INK,
});
const POSE: PathInWorldPose = { x: 10, y: 20, width: 400, height: 120 };

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
  registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
  await loadFontOutlines('bars');
});

function bounds(items: ReturnType<typeof textEffectItems>) {
  return items.map((it) => it.parts.map((p) => boundsOfPath(p.path)));
}

describe('textEffectItems', () => {
  it("a text node's items are its clusters", () => {
    const items = textEffectItems(text('Hi'), POSE);
    expect(items.map((it) => it.length)).toEqual([60, 60]);
    expect(items[0]!.parts).toHaveLength(1);
    expect(items[0]!.parts[0]!.fill).toEqual(INK);
    expect(boundsOfPath(items[0]!.parts[0]!.path)).toMatchObject({ x: 0, width: 20, height: 50 });
  });

  it('rotation is ignored and scale grows the glyphs', () => {
    const plain = textEffectItems(text('Hi'), POSE);
    expect(textEffectItems(text('Hi'), { ...POSE, rotation: 30 })).toEqual(plain);
    const scaled = textEffectItems(text('Hi'), { ...POSE, transform: [2, 0, 0, 2] });
    expect(scaled.map((it) => it.length)).toEqual(plain.map((it) => it.length * 2));
    expect(scaled.map((it) => it.middle)).toEqual(plain.map((it) => it.middle * 2));
    const twice = bounds(plain).map((b) => b.map((r) => ({
      ...r, x: r.x * 2, y: r.y * 2, width: r.width * 2, height: r.height * 2,
    })));
    expect(bounds(scaled)).toEqual(twice);
  });

  it("a cluster's decoration rules come as bands, grown with the glyphs", () => {
    const ruled: TextOutlineSource = { text: 'Hi', style: { fontFamily: 'bars', fontSize: 100, underline: true }, fill: INK };
    const plain = textEffectItems(ruled, POSE);
    expect(plain.map((it) => it.bands?.length)).toEqual([1, 1]);
    const [band] = plain[0]!.bands!;
    expect(band).toMatchObject({ x0: 0, x1: 60, fill: INK, stroke: null });
    expect(band!.y1).toBeGreaterThan(band!.y0);
    const [twice] = textEffectItems(ruled, { ...POSE, transform: [2, 0, 0, 2] })[0]!.bands!;
    expect(twice).toEqual({ ...band, x0: 0, x1: 120, y0: band!.y0 * 2, y1: band!.y1 * 2 });
    expect(textEffectItems(text('Hi'), POSE)[0]!.bands).toEqual([]);
  });

  it('empty and space-only text has no ink', () => {
    expect(textEffectItems(text(''), POSE)).toEqual([]);
    const spaces = textEffectItems(text('  '), POSE);
    expect(spaces.length).toBeGreaterThan(0);
    for (const it of spaces) expect(it.parts).toEqual([]);
  });

  it('outlines still loading answer no items and note a font read, and items appear once they land', async () => {
    registerFontOutlines('late', {}, new ArrayBuffer(4), { parser: () => BARS });
    const src = text('Hi', 'late');
    const read = withOutsideReads(() => textEffectItems(src, POSE));
    expect(read.value).toEqual([]);
    expect(read.outside).toBe(true);
    const before = faceGeneration();
    await loadTextOutlines(src);
    expect(faceGeneration()).not.toBe(before);
    expect(textEffectItems(src, POSE)).toHaveLength(2);
  });

  it('warns once per family when the text can have no outlines, and lays nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(textEffectItems(text('Hi', 'unregistered'), POSE)).toEqual([]);
    expect(textEffectItems(text('Ho', 'unregistered'), POSE)).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/"unregistered".*no outlines registered/);
    warn.mockRestore();
  });

  it('logs a rejected outline load instead of discarding it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const boom = new Error('boom');
    vi.mocked(loadTextOutlines).mockRejectedValueOnce(boom);
    registerFontOutlines('doomed', {}, new ArrayBuffer(4), { parser: () => BARS });
    expect(textEffectItems(text('Hi', 'doomed'), POSE)).toEqual([]);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"doomed" failed/), boom));
    warn.mockRestore();
  });

  it('notes a font read when the outlines are there too', () => {
    expect(withOutsideReads(() => textEffectItems(text('Hi'), POSE)).outside).toBe(true);
  });

  it("a text node's items wrap in the box its padding insets, as it draws", () => {
    const data = { text: 'Hi Hi', style: { fontFamily: 'bars', fontSize: 100, wrap: true }, fill: INK };
    const node = (padding: number) => ({ id: 't', kind: 'text', layer: 'main', pose: POSE, data: { ...data, padding } });
    const laid = (padding: number) => TEXT_PAINTER.effectItems!(node(padding) as never, POSE).length;
    expect(laid(0)).toBe(5);
    expect(laid(100)).toBeLessThan(5);
  });
});
