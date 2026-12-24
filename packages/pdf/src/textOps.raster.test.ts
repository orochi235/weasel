/** Text in a face with no font file and no outlines, drawn through the raster hook. */
import { loadFontOutlines, registerCanvasFont, registerFontOutlines, unregisterCanvasFont } from '@weasel-js/font';
import {
  __setGlyphRasterizerForTests, _resetFontOutlinesForTests, _resetFontRegistryForTests,
} from '@weasel-js/font/test-seams';
import { type DrawCommand, type GroupDrawCommand, type TextDrawCommand, textCommandFromRuns } from '@weasel-js/renderer';
import type { ResolvedRun } from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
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

  it('is cut from the raster at its own glyphs when the rest of the command is written as text', async () => {
    const { s, skipped } = await render(textCmd([run('Ab', 'sans-serif'), run('Cd', CANVAS)]));
    expect(raster).toHaveBeenCalledTimes(1);
    const [only] = rastered();
    expect(only!.clip).toMatchObject({ kind: 'rect' });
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
