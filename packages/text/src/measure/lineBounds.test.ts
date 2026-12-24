import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import {
  _resetDynamicFontsForTests, _resetFallbackForTests, _resetFontRegistryForTests, __setGlyphRasterizerForTests,
} from '@weasel-js/font/test-seams';
import type { Rect } from '@weasel-js/geom';
import { textLineBoxes } from './lineBoxes';
import { _lineBoundsFacesForTests, textLineBounds } from './lineBounds';
import type { TextPose } from '../pose';

/** Register an atlas of size 32 as `inter`, holding `advances` by character and kerning `kernings` by pair. */
async function registerAtlas(advances: Record<string, number>, kernings: [string, string, number][] = []): Promise<void> {
  const font = {
    ...FIXTURE_FONT,
    chars: Object.entries(advances).map(([ch, a]) => ({
      id: ch.codePointAt(0)!, x: 0, y: 0, width: a, height: 28, xoffset: 0, yoffset: 4, xadvance: a, page: 0,
    })),
    kernings: kernings.map(([l, r, amount]) => ({ first: l.codePointAt(0)!, second: r.codePointAt(0)!, amount })),
  };
  global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
    ? Promise.resolve({ ok: true, json: () => Promise.resolve(font) })
    : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) }))) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
  await registerFont('inter', {}, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
}

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
});
afterEach(() => vi.restoreAllMocks());

const pose = (text: string, over: Partial<TextPose> = {}, style: TextPose['style'] = {}): TextPose => ({
  x: 10, y: 20, width: 1000, height: 400, text, ...over, style: { fontFamily: 'inter', fontSize: 32, ...style },
});

const holds = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6
  && inner.x + inner.width <= outer.x + outer.width + 1e-6 && inner.y + inner.height <= outer.y + outer.height + 1e-6;

function expectHeld(p: TextPose): Rect {
  const bound = textLineBounds(p);
  expect(bound).not.toBeNull();
  const boxes = textLineBoxes(p);
  expect(boxes.length).toBeGreaterThan(0);
  for (const b of boxes) expect(holds(bound!, b), `bound ${JSON.stringify(bound)} box ${JSON.stringify(b)}`).toBe(true);
  return bound!;
}

describe('textLineBounds and kerning', () => {
  // Half-em letters, and a quarter em more between A and B: far past the tenth the margin allows.
  beforeEach(() => registerAtlas({ A: 16, B: 16 }, [['A', 'B', 8]]));

  it('holds a line of positively kerned pairs', () => {
    expectHeld(pose('ABABABABABAB'));
  });

  it('holds them wrapped, a word wider than the box included', () => {
    expectHeld(pose('ABABABABABAB ABABABABABAB', { width: 200 }, { wrap: true }));
  });

  it('holds them across runs of unlike size', () => {
    expectHeld(pose('ABABABABABAB', { runs: [{ text: 'ABABAB', fontSize: 48 }, { text: 'ABABAB' }] }));
  });
});

describe('textLineBounds and CRLF', () => {
  beforeEach(() => registerAtlas({ A: 16, B: 16 }));
  const height = (p: TextPose): number => textLineBounds(p)!.height;

  it('counts a CRLF as one break', () => {
    expect(height(pose('A\r\nB'))).toBe(height(pose('A\nB')));
    expect(height(pose('A\r\n\r\nB'))).toBe(height(pose('A\n\nB')));
  });

  it('counts a CRLF split across runs as one break', () => {
    // Two runs either way, since a line of several may stand taller.
    expect(height(pose('A\r\nB', { runs: [{ text: 'A\r' }, { text: '\nB' }] })))
      .toBe(height(pose('A\nB', { runs: [{ text: 'A\n' }, { text: 'B' }] })));
  });

  it('counts a lone CR, and a CR the text ends on, as a break', () => {
    expect(height(pose('A\rB'))).toBe(height(pose('A\nB')));
    expect(height(pose('A\r'))).toBe(height(pose('A\n')));
    expect(height(pose('A\r'))).toBeGreaterThan(height(pose('A')));
  });
});

describe('textLineBounds and shrink to fit', () => {
  beforeEach(() => registerAtlas({ A: 16, B: 16 }));
  const headline = 'AB'.repeat(40);

  it('holds a fitted headline inside its box', () => {
    const p = pose(headline, { width: 200, height: 40, fit: 'shrink' });
    const bound = expectHeld(p);
    expect(holds({ x: p.x, y: p.y, width: p.width, height: p.height }, bound)).toBe(true);
  });

  it('keeps the whole bound for a box nothing fits in', () => {
    const p = pose(headline, { width: 0, height: 40, fit: 'shrink' });
    expect(textLineBounds(p)!.width).toBeGreaterThan(1000);
  });
});

describe('textLineBounds and a soft hyphen', () => {
  // The face bakes a wide ASCII hyphen and no U+2010; the dynamic tier's U+2010 is narrow.
  beforeEach(() => {
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: (_f, _w, _s, cp) => ({
        width: 4, height: 24, alpha: new Uint8ClampedArray(4 * 24).fill(255), left: 0, top: 26, advance: cp === 0x2010 ? 9.6 : 24,
      }),
    });
  });

  it('measures the hyphen layout draws, the face\'s own before the fallback\'s', async () => {
    await registerAtlas({ S: 16, i: 16, l: 16, b: 16, e: 16, '-': 96 });
    const p = pose('Sil\u00adbe', { width: 58 }, { wrap: true });
    const bound = expectHeld(p);
    // Bound by the 3 em hyphen, not the 0.2 em one.
    expect(bound.width).toBeGreaterThan((5 * 16 + 96) * 1.1);
  });
});

describe('textLineBounds faces', () => {
  beforeEach(() => registerAtlas({ A: 16, B: 16 }));

  it('holds at most 64, and measures an evicted one the same again', () => {
    const first = textLineBounds(pose('ABAB', {}, { fontWeight: 400 }));
    for (let i = 0; i < 200; i++) textLineBounds(pose('ABAB', {}, { fontWeight: 300 + i / 2 }));
    expect(_lineBoundsFacesForTests()).toBeLessThanOrEqual(64);
    expect(textLineBounds(pose('ABAB', {}, { fontWeight: 400 }))).toEqual(first);
  });
});
