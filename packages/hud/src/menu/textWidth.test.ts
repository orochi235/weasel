import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import {
  _resetDynamicFontsForTests, _resetFallbackForTests, _resetFontRegistryForTests, __setGlyphRasterizerForTests,
} from '@weasel-js/font/test-seams';
import type { OpenMenu } from '@weasel-js/routing';
import type { HudDrawCtx } from '../widget';
import { ellipsize, estimateWidth, textWidth } from './textWidth';
import { createMenuWidget } from './menuWidget';
import { menuTokens, THEME_METRICS as m } from './menu.fixture';

const FAMILY = 'Fixture Face';
const A = FIXTURE_FONT.chars[0]!.xadvance;
const B = FIXTURE_FONT.chars[1]!.xadvance;
const AB_KERN = FIXTURE_FONT.kernings[0]!.amount;
const SIZE = FIXTURE_FONT.info.size;

const realFetch = global.fetch;
const realBitmap = global.createImageBitmap;

beforeEach(async () => {
  _resetFontRegistryForTests();
  global.fetch = vi.fn(async (url: string) => (url.endsWith('.json')
    ? { ok: true, json: async () => FIXTURE_FONT }
    : { ok: true, blob: async () => new Blob(['PNG'], { type: 'image/png' }) })) as never;
  global.createImageBitmap = vi.fn(async () => ({ width: 512, height: 512, close() {} })) as never;
  await registerFont(FAMILY, {}, '/fixture.json', '/fixture.png');
});
afterEach(() => {
  _resetFontRegistryForTests();
  global.fetch = realFetch;
  global.createImageBitmap = realBitmap;
});

describe('textWidth', () => {
  // Kerning is part of the sum because layout applies it: A→B is the fixture's one pair.
  it('sums the atlas advances, and kerning, scaled from the atlas size', () => {
    expect(textWidth('AAB', 13, FAMILY)).toBeCloseTo((A + A + B + AB_KERN) * 13 / SIZE, 6);
    expect(textWidth('BA', 20, FAMILY)).toBeCloseTo((B + A) * 20 / SIZE, 6);
  });

  it('gives a soft hyphen no width, and kerns the letters either side of it as a pair', () => {
    expect(textWidth('A\u00adB', 13, FAMILY)).toBeCloseTo(textWidth('AB', 13, FAMILY), 6);
  });
});

describe('textWidth of a code point the face lacks', () => {
  beforeEach(() => {
    _resetDynamicFontsForTests();
    _resetFallbackForTests();
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 20, height: 24, alpha: new Uint8ClampedArray(20 * 24).fill(255), left: 0, top: 20, advance: 30 }),
    });
  });
  afterEach(() => { _resetDynamicFontsForTests(); });

  // The renderer draws it from the canvas fallback, whose glyphs are baked at 48 px.
  it('measures it by the fallback glyph the renderer draws, not an estimate', () => {
    expect(textWidth('あ', 48, FAMILY)).toBeCloseTo(30, 3);
    expect(textWidth('Aあ', 48, FAMILY)).toBeCloseTo(A * 48 / SIZE + 30, 3);
  });
});

describe('estimateWidth', () => {
  it('counts an emoji as one character, and an invisible one as none', () => {
    expect(estimateWidth('a😀', 10)).toBeCloseTo(estimateWidth('ab', 10), 6);
    expect(estimateWidth('co\u00adop', 10)).toBeCloseTo(estimateWidth('coop', 10), 6);
  });
});

describe('a menu widget with no measure of its own', () => {
  const ctx = {
    dims: { width: 800, height: 600 }, defaultFont: FAMILY,
    tokens: menuTokens({ '--wzl-surface-popover': '#222', '--wzl-surface-hover': '#333', '--wzl-fg': '#eee', '--wzl-fg-muted': '#888', '--wzl-border': '#444', '--wzl-shadow': '#0008' }),
    color: () => undefined,
  } as never as HudDrawCtx;

  it('measures in no guessed family before the hud has drawn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    createMenuWidget({
      open: { seq: 1, source: 'pointer', client: { x: 10, y: 10 }, entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
      close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), onChange: () => {},
    });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('sizes its panel from the family the hud draws in', () => {
    const label = 'A'.repeat(20);
    const open: OpenMenu = {
      seq: 1, source: 'pointer', client: { x: 10, y: 10 },
      entries: [{ kind: 'item', key: 'a', label, run: () => {} }],
    };
    const w = createMenuWidget({
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), onChange: () => {},
    });
    w.draw(ctx);
    expect(w.bounds.width).toBe(Math.ceil(20 * A * m.font.size / SIZE) + m.padX * 2 + m.iconSize + m.gap * 2 + m.labelPad);
  });
});

describe('ellipsize', () => {
  const face = FAMILY;
  const w = (s: string) => textWidth(s, 10, face);

  it('keeps a label that fits, and cuts one that does not to the width, ending it with an ellipsis', () => {
    expect(ellipsize('Layer', w('Layer'), 10, face)).toBe('Layer');
    const cut = ellipsize('A very long layer name', w('A very…'), 10, face);
    expect(cut).toBe('A very…');
    expect(textWidth(cut, 10, face)).toBeLessThanOrEqual(w('A very…'));
  });

  it('drops a space before the ellipsis, and gives nothing where the ellipsis alone does not fit', () => {
    expect(ellipsize('Ab cdefgh', w('Ab …'), 10, face)).toBe('Ab…');
    expect(ellipsize('Abc', w('…') - 1, 10, face)).toBe('');
  });

  it('takes the longest prefix that fits, where kerning against the ellipsis lets a longer one fit than a shorter', async () => {
    const glyph = (ch: string, xadvance: number) => ({
      id: ch.codePointAt(0)!, x: 0, y: 0, width: xadvance, height: 28, xoffset: 0, yoffset: 4, xadvance, page: 0,
    });
    const font = {
      ...FIXTURE_FONT,
      chars: [glyph('A', 8), glyph('B', 8), glyph('C', 2), glyph('D', 8), glyph('E', 8), glyph('…', 14)],
      kernings: [{ first: 'C'.codePointAt(0)!, second: 0x2026, amount: -5 }],
    };
    global.fetch = vi.fn(async (url: string) => (url.endsWith('.json')
      ? { ok: true, json: async () => font }
      : { ok: true, blob: async () => new Blob(['PNG'], { type: 'image/png' }) })) as never;
    await registerFont('Kerned', {}, '/kerned.json', '/kerned.png');
    expect(ellipsize('ABCDE', 29, SIZE, 'Kerned')).toBe('ABC…');
  });

  it('cuts between grapheme clusters, never inside one', () => {
    const cut = ellipsize('e\u0301e\u0301e\u0301e\u0301', w('e\u0301…'), 10, face);
    expect(cut).toBe('e\u0301…');
  });
});
