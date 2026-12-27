import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadFontOutlines, registerFont, registerFontOutlines, warmFonts, FIXTURE_FONT } from '@weasel-js/font';
import { registerCanvasFont, resetBakeBudget } from '@weasel-js/font';
import { __setGlyphRasterizerForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { mat3 } from '@weasel-js/geom';
import type { TextDrawCommand } from './DrawCommand';
import { cullDrawCommands } from './cullDrawCommands';
import { settledTextBox, textBox, textLayerBox } from './textBounds';
import { laidOutText } from './textLayout';
import { textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
import { evictRunsForRefill } from '@weasel-js/text';

const underlined = (letterSpacing: number): TextDrawCommand => ({
  kind: 'text', x: 0, y: 0,
  runs: [{
    text: 'AB', fontFamily: 'inter', fontSize: 16, fontWeight: 400,
    fontStyle: 'normal', fill: { paint: { kind: 'solid', color: '#000' } },
    letterSpacing,
    underline: true, strikethrough: false, overline: false, baselineShift: 0,
  }],
  maxWidth: Infinity, align: 'left', style: {},
});

beforeEach(async () => {
  const encoder = new TextEncoder();
  global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
    ? Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) })
    : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })) })),
  ) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
  _resetFontRegistryForTests();
  await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
});

describe('textBox', () => {
  it('holds an underline run out past its last letter by a wide letter spacing', () => {
    const cmd = underlined(32);
    const { laid } = laidOutText(cmd);
    // A rule runs to its last glyph's pen step, tracking included.
    const glyphs = laid.lines[0]!.glyphs;
    const last = glyphs[glyphs.length - 1]!;
    const ruleEnd = last.x + last.step;
    expect(last.step - last.advance).toBe(32);
    expect(textBox(cmd, mat3.identity())!.maxX).toBeGreaterThanOrEqual(ruleEnd);
  });

  it('grows a layer\'s kept box to an outline once its face loads, without asking for the load', async () => {
    const parser = vi.fn(() => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 0L4 0L4 -1Z',
    }));
    await registerFont('swash', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    registerFontOutlines('swash', {}, new ArrayBuffer(4), { parser });
    const text = underlined(0);
    const cmd = { kind: 'text-layer' as const, texts: [{ ...text, runs: text.runs.map((r) => ({ ...r, fontFamily: 'swash' })) }] };
    const before = textLayerBox(cmd, mat3.identity())!;
    await new Promise((r) => setTimeout(r, 0));
    expect(parser).not.toHaveBeenCalled();
    await loadFontOutlines('swash');
    expect(textLayerBox(cmd, mat3.identity())!.maxX).toBeGreaterThan(before.maxX + 16);
  });
});

describe('text that inks some of its cells', () => {
  const inked = (inkCells: TextDrawCommand['inkCells'], text = 'ABAB'): TextDrawCommand => {
    const cmd = underlined(0);
    return { ...cmd, runs: cmd.runs.map((r) => ({ ...r, text })), inkCells };
  };

  it('is boxed by those cells, on whichever line they are', () => {
    const box = (cmd: TextDrawCommand) => textBox(cmd, mat3.identity());
    const whole = box(inked(undefined))!;
    const last = box(inked([[3, 4]]))!;
    expect(last.maxX).toBe(whole.maxX);
    expect(last.minX).toBeGreaterThan(whole.minX);
    expect(box(inked([]))).toBeNull();
    const below = box(inked([[2, 3]], 'AB\nAB'))!;
    expect(below.minX).toBe(box(inked([[0, 1]], 'AB\nAB'))!.minX);
    expect(below.maxY).toBe(box(inked(undefined, 'AB\nAB'))!.maxY);
    expect(below.minY).toBeGreaterThan(box(inked(undefined, 'AB\nAB'))!.minY);
  });

  it('inks all of the text it is refilled with', () => {
    const cmd = textCommandFromRuns(0, 0, [{ text: 'AB' }], { fontFamily: 'inter', fontSize: 16 }) as TextDrawCommand;
    cmd.inkCells = [[0, 1]];
    evictRunsForRefill(cmd.runs);
    textCommandFromRunsInto(cmd, 0, 0, [{ text: 'BA' }], { fontFamily: 'inter', fontSize: 16 });
    expect(cmd.inkCells).toBeUndefined();
  });
});

describe('cullDrawCommands on text', () => {
  const PAGE = { x: 0, y: 0, width: 100, height: 100 };
  const kept = (cmd: TextDrawCommand, m = mat3.identity()) => cullDrawCommands([cmd], m, PAGE, 1).length === 1;

  it('drops text whose glyphs miss the screen, and keeps text that overflows onto it', () => {
    // Placed left of the screen in a box a unit wide, its glyphs run on past it.
    expect(kept({ ...underlined(0), x: -20, y: 10, width: 1, height: 1 })).toBe(true);
    expect(kept({ ...underlined(0), x: -500, y: 10 })).toBe(false);
    expect(kept({ ...underlined(0), x: 10, y: 400 })).toBe(false);
  });

  it('bounds text by where its transform puts it, each time it is asked', () => {
    const cmd = { ...underlined(0), x: 10, y: 400 };
    expect(kept(cmd)).toBe(false);
    expect(kept(cmd, mat3.translated(mat3.identity(), 0, -380))).toBe(true);
    expect(kept(cmd)).toBe(false);
  });

  it('keeps text a stroke reaches in from', () => {
    const cmd = { ...underlined(0), x: -70, y: 10 };
    const stroke = { paint: { kind: 'solid' as const, color: '#000' }, width: 60 };
    expect(kept(cmd)).toBe(false);
    expect(kept({ ...cmd, runs: cmd.runs.map((r) => ({ ...r, stroke })) })).toBe(true);
  });

  it('keeps text wherever it is while its face has yet to load, so drawing it asks for the face', async () => {
    _resetFontRegistryForTests();
    void registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png', { lazy: true });
    const cmd = { ...underlined(0), x: -500, y: 10 };
    expect(kept(cmd)).toBe(true);
    await warmFonts(['inter']);
    expect(kept(cmd)).toBe(false);
  });
});

describe('textLayerBox', () => {
  it('measures a layer again once a face lands', async () => {
    _resetFontRegistryForTests();
    const texts = [underlined(0)];
    const layer = { kind: 'text-layer' as const, texts };
    const before = textLayerBox(layer, mat3.identity());
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
    const fresh = textLayerBox({ kind: 'text-layer', texts: [...texts] }, mat3.identity());
    expect(fresh).not.toEqual(before);
    expect(textLayerBox(layer, mat3.identity())).toEqual(fresh);
  });

  it('measures a layer again once one of its texts is refilled in place', () => {
    const style = { fontFamily: 'inter', fontSize: 16 };
    const cmd = textCommandFromRuns(0, 0, [{ text: 'A' }], style) as TextDrawCommand;
    const layer = { kind: 'text-layer' as const, texts: [cmd] };
    const before = textLayerBox(layer, mat3.identity())!;
    evictRunsForRefill(cmd.runs);
    textCommandFromRunsInto(cmd, 500, 0, [{ text: 'AAAA' }], style);
    const after = textLayerBox(layer, mat3.identity())!;
    expect(after.minX).toBeGreaterThan(before.maxX);
    expect(after).toEqual(textLayerBox({ kind: 'text-layer', texts: [cmd] }, mat3.identity()));
  });

describe('text whose glyphs wait to bake', () => {
  it('has the box it keeps once they have, ink past its advance included', async () => {
    _resetFontRegistryForTests();
    registerCanvasFont('Swash');
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 200, height: 24, alpha: new Uint8ClampedArray(200 * 24).fill(255), left: 0, top: 20, advance: 10 }),
    });
    resetBakeBudget(0);
    try {
      const own = underlined(0);
      const cmd = { ...own, runs: own.runs.map((r) => ({ ...r, fontFamily: 'Swash' })) };
      const layer = { kind: 'text-layer' as const, texts: [cmd] };
      const boxes = () => [settledTextBox(cmd, mat3.identity()), textLayerBox(layer, mat3.identity())];
      const glyph = () => laidOutText(cmd).laid.lines[0]!.glyphs[0]!;
      const before = boxes();
      expect(glyph().glyph!.page).toBe(-1);
      expect(before[0]!.maxX).toBeGreaterThan(glyph().advance + 16);
      await new Promise((r) => setTimeout(r, 50));
      expect(glyph().glyph!.page).toBe(0);
      expect(boxes()).toEqual(before);
      expect(textBox(cmd, mat3.identity())).toEqual(before[0]);
    } finally {
      resetBakeBudget();
      __setGlyphRasterizerForTests(null);
    }
  });
});
});
