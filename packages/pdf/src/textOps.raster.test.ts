/** Text in a face with no font file and no outlines, drawn through the raster hook. */
import {
  loadFontOutlines, registerCanvasFont, registerFontOutlines, setFontFallbackPolicy, unregisterCanvasFont,
} from '@weasel-js/font';
import {
  __setGlyphRasterizerForTests, _resetDynamicFontsForTests, _resetFallbackForTests, _resetFontOutlinesForTests,
  _resetFontRegistryForTests,
} from '@weasel-js/font/test-seams';
import {
  type DrawCommand, type GroupDrawCommand, laidOutText, type TextDrawCommand, textCommandFromRuns,
} from '@weasel-js/renderer';
import { cachedPaintRuns, registerBidi, type ResolvedRun } from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { bidi } from '@weasel-js/bidi';
import type { Rect } from '@weasel-js/geom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registryFontSource } from './fonts/fontSource';
import { latin1 } from './latin1';
import { writePdf, type RasterPixels } from './writePdf';

const CANVAS = 'pdf-canvas-face';

function interBytes(): ArrayBuffer {
  const buf = readFileSync(resolve(import.meta.dirname, '../../../assets/fonts/inter/inter.ttf'));
  // Built in this test's realm: the registry's `instanceof ArrayBuffer` rejects Node's.
  const out = new ArrayBuffer(buf.byteLength);
  new Uint8Array(out).set(buf);
  return out;
}

beforeEach(async () => {
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 16, descent: 4 }),
    rasterize: () => ({ width: 10, height: 12, alpha: new Uint8ClampedArray(120).fill(255), left: 0, top: 12, advance: 12 }),
  });
  registerCanvasFont(CANVAS);
  registerFontOutlines('sans-serif', {}, interBytes());
  await loadFontOutlines('sans-serif', {});
});
afterEach(() => {
  unregisterCanvasFont(CANVAS);
  __setGlyphRasterizerForTests(null);
  _resetDynamicFontsForTests();
  _resetFallbackForTests();
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
});

function run(text: string, fontFamily: string, over: Partial<ResolvedRun> = {}): ResolvedRun {
  return {
    text, fontFamily, fontSize: 20, fontWeight: 400, fontStyle: 'normal', fill: { paint: { color: '#336699' } },
    letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0, ...over,
  };
}

const textCmd = (runs: ResolvedRun[]): TextDrawCommand =>
  ({ kind: 'text', x: 10, y: 30, runs, style: { fontFamily: CANVAS, fontSize: 20 } });

/** A raster the size the hook is asked for. */
const raster = vi.fn(async (_cmds: readonly DrawCommand[], rect: Rect, scale: number): Promise<RasterPixels> => {
  const width = Math.ceil(rect.width * scale);
  const height = Math.ceil(rect.height * scale);
  return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
});

async function render(cmd: TextDrawCommand, rasterize: typeof raster | null = raster) {
  raster.mockClear();
  const { bytes, skipped } = await writePdf(
    [{ width: 300, height: 200, commands: [cmd] }],
    { fonts: registryFontSource, compress: false, ...(rasterize ? { rasterize } : {}) },
  );
  return { s: latin1(bytes), skipped };
}

/** The text commands handed to the hook, at any depth, and the clip of the group around each. */
function rastered(): { text: TextDrawCommand; clip: GroupDrawCommand['clip'] }[] {
  const out: { text: TextDrawCommand; clip: GroupDrawCommand['clip'] }[] = [];
  const walk = (cmds: readonly DrawCommand[], clip: GroupDrawCommand['clip']) => {
    for (const c of cmds) {
      if (c.kind === 'group') walk(c.children, c.clip ?? clip);
      else if (c.kind === 'text') out.push({ text: c, clip });
    }
  };
  for (const [cmds] of raster.mock.calls) walk(cmds, undefined);
  return out;
}

const INK_BOX = { width: 10, height: 12, left: 0, top: 12, advance: 12 };

/** The canvas tier drawing every glyph in `box`, in pixels at 48 to the em, and each of `colored` in color. */
function drawGlyphsIn(box: typeof INK_BOX, colored: readonly string[] = []): void {
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 16, descent: 4 }),
    rasterize: () => ({ ...box, alpha: new Uint8ClampedArray(box.width * box.height).fill(255) }),
    rasterizeColor: (_f, _w, _s, text) => (colored.includes(text)
      ? { ...box, rgba: new Uint8ClampedArray(box.width * box.height * 4).fill(200) } : null),
  });
}

/** Each glyph `cmd` lays out, with whether the renderer puts ink down for it. */
function glyphsOf(cmd: TextDrawCommand): { ch: string; x: number; y: number; inked: boolean }[] {
  const { laid } = laidOutText(cmd, 'keep');
  const { groups } = cachedPaintRuns(laid, cmd.runs, { inkCells: cmd.inkCells });
  const pens = new Set(groups.flatMap((g) => [
    ...g.quads.map((q) => `${q.penX} ${q.baselineY}`), ...g.glyphs.map((o) => `${o.x} ${o.baselineY}`),
  ]));
  return laid.lines.flatMap((line) => line.glyphs.map((g) => (
    { ch: String.fromCodePoint(g.cp), x: g.x, y: g.baselineY, inked: pens.has(`${g.x} ${g.baselineY}`) }
  )));
}

/** The characters `cmd` puts ink down for. */
const inkOf = (cmd: TextDrawCommand): string => glyphsOf(cmd).filter((g) => g.inked).map((g) => g.ch).join('');

describe('the command the raster hook is handed', () => {
  it('inks only the glyphs the image is for, each where the whole command lays it out', async () => {
    const cmd = textCmd([run('Ab', 'sans-serif'), run('Cd', CANVAS, { letterSpacing: -4 }), run('Ef', 'sans-serif')]);
    await render(cmd);
    const [only] = rastered();
    expect(inkOf(cmd)).toBe('AbCdEf');
    expect(inkOf(only!.text)).toBe('Cd');
    expect(only!.clip).toBeUndefined();
    const at = (c: TextDrawCommand) => glyphsOf(c).map(({ ch, x, y }) => ({ ch, x, y }));
    expect(at(only!.text)).toEqual(at(cmd));
    // The runs a shaper would be given are the command's own.
    expect(only!.text.runs).toBe(cmd.runs);
  });

  it('keeps an italic glyph\'s overhang, on either side of its slot', async () => {
    drawGlyphsIn({ width: 60, height: 40, left: -24, top: 30, advance: 12 });
    const cmd = textCmd([run('AAAAAA', 'sans-serif'), run('f', CANVAS, { fontStyle: 'italic' }), run('AAAAAA', 'sans-serif')]);
    await render(cmd);
    const [only] = rastered();
    expect(only!.clip).toBeUndefined();
    const f = glyphsOf(cmd).find((g) => g.ch === 'f')!;
    const [, rect] = raster.mock.calls[0]!;
    const units = 20 / 48;
    expect(rect.x).toBeLessThanOrEqual(cmd.x + f.x - 24 * units);
    expect(rect.x + rect.width).toBeGreaterThanOrEqual(cmd.x + f.x + 36 * units);
    // The image is the glyph's and not the line's.
    expect(rect.width).toBeLessThan(60);
  });

  it('inks the glyphs of its own image on each line of wrapped, turned, and nested runs', async () => {
    const cmd = {
      ...textCmd([run('ab ', 'sans-serif'), run('CD EF', CANVAS, { rotate: 30 }), run(' gh ', 'sans-serif'), run('IJ', CANVAS)]),
      maxWidth: 60,
    };
    raster.mockClear();
    const transform = Float64Array.from([0.8, 0.6, 0, -0.6, 0.8, 0, 40, 5, 1]);
    await writePdf(
      [{ width: 300, height: 200, commands: [{ kind: 'group', transform, children: [cmd] }] }],
      { fonts: registryFontSource, compress: false, rasterize: raster },
    );
    expect(laidOutText(cmd, 'keep').laid.lines.length).toBeGreaterThan(1);
    const images = rastered();
    expect(images.map((r) => inkOf(r.text).trim())).toEqual(['CDEF', 'IJ']);
    expect(images.every((r) => r.clip === undefined)).toBe(true);
  });

  it('inks the visual run a right-to-left line gives it', async () => {
    const unregister = registerBidi(bidi);
    try {
      const cmd = textCmd([run('\u05d0\u05d1', CANVAS), run(' ab ', 'sans-serif'), run('\u05d2', CANVAS)]);
      await render(cmd);
      const images = rastered().map((r) => inkOf(r.text));
      expect(images).toEqual(['\u05d2', '\u05d1\u05d0']);
    } finally {
      unregister();
    }
  });

  it('leaves out an emoji the writer reported as omitted, though the renderer drawing the image has one for it', async () => {
    setFontFallbackPolicy('none');
    const { skipped } = await render(textCmd([run('\u{1F600}', 'sans-serif'), run('Cd', CANVAS)]));
    expect(skipped.filter((k) => k.kind === 'glyph').map((k) => k.detail.slice(0, 7))).toEqual(['U+1F600']);
    setFontFallbackPolicy('substitute');
    expect(inkOf(rastered()[0]!.text)).toBe('Cd');
  });

  it('draws an emoji of several code points without reporting any of them as omitted', async () => {
    drawGlyphsIn(INK_BOX, ['1\uFE0F\u20E3']);
    const { skipped } = await render(textCmd([run('C1\uFE0F\u20E3', CANVAS)]));
    // The keycap's three code points are cells 1 to 3, and its last draws it.
    expect(rastered().map((r) => r.text.inkCells)).toEqual([[[0, 1], [3, 4]]]);
    expect(skipped.map((k) => k.kind)).toEqual(['font']);
  });

  it('says a glyph whose outline lookup threw is drawn as an image, not left out', async () => {
    const { skipped } = await writePdf(
      [{ width: 300, height: 200, commands: [textCmd([run('Hi', CANVAS)])] }],
      { fonts: { ...registryFontSource, outline: () => { throw new Error('outline failed'); } }, compress: false, rasterize: raster },
    );
    expect(skipped).toEqual([{ kind: 'font', detail: expect.stringMatching(/outline failed.*drawn as an image/) }]);
  });

  it('is left as ink by a later composite only where its image was drawn', async () => {
    const cmd = textCmd([run('Ab', 'sans-serif'), run('Cd', CANVAS), run('Ef', 'sans-serif'), run('Gh', CANVAS)]);
    const cut: DrawCommand = {
      kind: 'group', composite: 'destination-out',
      children: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 9, height: 9 }, fill: { paint: { color: '#000' } } }],
    };
    raster.mockClear();
    raster.mockImplementationOnce(async () => { throw new Error('lost'); });
    await writePdf(
      [{ width: 300, height: 200, commands: [cmd, cut] }],
      { fonts: registryFontSource, compress: false, rasterize: raster },
    );
    const backdrop = rastered().at(-1)!;
    expect(inkOf(backdrop.text)).toBe('AbEfGh');
    expect(backdrop.clip).toBeUndefined();
  });
});

describe('text in a face with no font file and no outlines', () => {
  it('marks fallback images with their own language and leaves the catalog language unset for mixed text', async () => {
    const { s } = await render(textCmd([run('Ab', 'sans-serif', { lang: 'fr' }), run('Cd', CANVAS, { lang: 'ja' })]));
    expect(s).toMatch(/EMC\n\/Span <<\/Lang \(ja\)>> BDC[\s\S]*? Do\n/);
    expect(s.match(/\/Lang /g)).toHaveLength(2);
  });

  it('uses the raster hook when outline lookup throws', async () => {
    const { bytes } = await writePdf(
      [{ width: 300, height: 200, commands: [textCmd([run('Hi', CANVAS)])] }],
      { fonts: { ...registryFontSource, outline: () => { throw new Error('outline failed'); } }, compress: false, rasterize: raster },
    );
    expect(latin1(bytes)).toContain('/Subtype /Image');
  });

  it('draws the Ogham space mark when the face draws it', async () => {
    const { s } = await render(textCmd([run('\u1680', CANVAS)]));
    expect(s).toContain('/Subtype /Image');
  });

  it('is drawn through the raster hook as an image, and reported as drawn so', async () => {
    const { s, skipped } = await render(textCmd([run('Lane', CANVAS)]));
    expect(raster).toHaveBeenCalledTimes(1);
    expect(rastered().map((r) => r.text.runs.map((x) => x.text).join(''))).toEqual(['Lane']);
    expect(rastered()[0]!.clip).toBeUndefined();
    expect(s).toContain('/Subtype /Image');
    expect(s).not.toContain(' TJ');
    expect(skipped).toEqual([{ kind: 'font', detail: `${CANVAS} 400 normal has no font file to embed and no outlines; its text is drawn as an image` }]);
  });

  it('is an image of its own glyphs when the rest of the command is written as text', async () => {
    const { s, skipped } = await render(textCmd([run('Ab', 'sans-serif'), run('Cd', CANVAS)]));
    expect(raster).toHaveBeenCalledTimes(1);
    expect(inkOf(rastered()[0]!.text)).toBe('Cd');
    expect(s).toContain(' TJ');
    expect(skipped.map((k) => k.kind)).toEqual(['font']);
  });

  it('refreshes a bounds gradient after the text face loads', async () => {
    const styled = [{
      text: 'WWW', fontFamily: CANVAS, fontSize: 20,
      fill: { paint: {
        kind: 'linear-gradient' as const, units: 'bounds' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
        stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
      } },
    }];
    const cmd = textCommandFromRuns(10, 30, styled);
    const oldPaint = cmd.runs[0].fill?.paint;
    unregisterCanvasFont(CANVAS);
    registerFontOutlines(CANVAS, {}, interBytes());
    await loadFontOutlines(CANVAS, {});
    const existing = await render(cmd, null);
    const fresh = await render(textCommandFromRuns(10, 30, styled), null);
    expect(cmd.runs[0].fill?.paint).not.toEqual(oldPaint);
    expect(fresh.s).toContain('/Coords');
    expect(existing.s.match(/\/Coords \[.*?\]/)?.[0]).toBe(fresh.s.match(/\/Coords \[.*?\]/)?.[0]);
  });

  it('draws no underline twice: the rules are written as paths, and the raster holds none', async () => {
    await render(textCmd([run('Lane', CANVAS, { underline: true })]));
    expect(rastered()[0]!.text.runs.every((r) => !r.underline)).toBe(true);
  });

  it('is left out glyph by glyph, as before, with no raster hook', async () => {
    const { skipped } = await render(textCmd([run('Hi', CANVAS)]), null);
    expect(skipped.map((k) => k.kind)).toEqual(['glyph', 'glyph']);
  });

  it('goes to the renderer under its group\'s alpha and color matrix, which the image is not put through again', async () => {
    const colorMatrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0.5];
    raster.mockClear();
    const cmd = textCmd([run('Lane', CANVAS)]);
    const { bytes } = await writePdf(
      [{ width: 300, height: 200, commands: [{ kind: 'group', alpha: 0.5, colorMatrix, children: [cmd] }] }],
      {
        fonts: registryFontSource, compress: false,
        rasterize: async (cmds, rect, scale) => ({ ...(await raster(cmds, rect, scale)), width: 1, height: 1, data: new Uint8ClampedArray(4) }),
      },
    );
    expect(raster.mock.calls[0]![0]).toMatchObject([{ alpha: 0.5, colorMatrix, children: [{ kind: 'text' }] }]);
    const s = latin1(bytes);
    expect(s).not.toContain('/ca');
    expect(/\/DeviceGray [^\n]*\nstream\n([\s\S])\nendstream/.exec(s)?.[1]).toBe('\0');
  });
});
