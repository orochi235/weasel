import { loadFontOutlines, registerFont, registerFontOutlines, type ResolveResult } from '@weasel-js/font';
import {
  __setGlyphRasterizerForTests,
  _resetDynamicFontsForTests,
  _resetFallbackForTests,
  _resetFontOutlinesForTests,
  _resetFontRegistryForTests,
} from '@weasel-js/font/test-seams';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import {
  layoutRuns,
  type ResolvedRun,
  SYNTHETIC_ITALIC_RADIANS,
  syntheticBoldOffset,
  verticalAlignOffset,
} from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { pathFromD, transformPath } from '@weasel-js/geom';
import { MAX_DASH_RUNS } from '@weasel-js/paint';
import { dashRunLength } from '@weasel-js/stroke';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { num } from './num';
import { type PdfFontSource, registryFontSource } from './fonts/fontSource';
import { latin1 } from './latin1';
import { writePdf } from './writePdf';

const INTER = resolve(import.meta.dirname, '../../../assets/fonts/inter');
const SIZE = 20;

function interBytes(): ArrayBuffer {
  const buf = readFileSync(`${INTER}/inter.ttf`);
  // Built in this test's realm: the registry's `instanceof ArrayBuffer` rejects Node's.
  const out = new ArrayBuffer(buf.byteLength);
  new Uint8Array(out).set(buf);
  return out;
}

async function registerOutlines(family: string): Promise<void> {
  registerFontOutlines(family, {}, interBytes());
  await loadFontOutlines(family, {});
}

/** Inter's real atlas at 400 only, so 700 is faked from it, with its outlines behind it. */
async function registerAtlas(family: string): Promise<void> {
  const metrics = JSON.parse(readFileSync(`${INTER}/inter.json`, 'utf8'));
  global.fetch = vi.fn().mockImplementation((url: string) =>
    url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(metrics) })
      : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) }),
  ) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 256, close: vi.fn() } as unknown as ImageBitmap);
  await registerFont(family, { weight: 400 }, `/${family}.json`, `/${family}.png`);
  registerFontOutlines(family, { weight: 400 }, interBytes());
  await loadFontOutlines(family, { weight: 400 });
}

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
  await registerOutlines('sans-serif');
});
afterEach(() => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
});

function run(text: string, over: Partial<ResolvedRun> = {}): ResolvedRun {
  return {
    text,
    fontFamily: 'sans-serif',
    fontSize: SIZE,
    fontWeight: 400,
    fontStyle: 'normal',
    fill: { paint: { color: '#336699' } },
    letterSpacing: 0,
    underline: false,
    strikethrough: false,
    overline: false,
    baselineShift: 0,
    ...over,
  };
}

function textCmd(runs: ResolvedRun[], over: Partial<TextDrawCommand> = {}): TextDrawCommand {
  return { kind: 'text', x: 10, y: 30, runs, style: { fontFamily: 'sans-serif', fontSize: SIZE }, ...over };
}

async function render(cmd: TextDrawCommand, fonts: PdfFontSource = registryFontSource) {
  const { bytes, skipped } = await writePdf([{ width: 300, height: 200, commands: [cmd] }], { fonts, compress: false });
  const s = latin1(bytes);
  const content = s.slice(s.indexOf('stream\n') + 7, s.indexOf('\nendstream'));
  return { s, content, skipped };
}

/** The operand of each `TJ`, as its hex strings and numbers in order. */
function tjOf(content: string): (string | number)[][] {
  return [...content.matchAll(/^\[(.*)\] TJ$/gm)].map((m) =>
    [...m[1].matchAll(/<([0-9A-F]+)>|(-?[\d.]+)/g)].map((t) => (t[1] !== undefined ? t[1] : Number(t[2]))),
  );
}

async function gidHex(cp: number, family = 'sans-serif', weight = 400): Promise<string> {
  const e = (await registryFontSource.embedding(family, weight, 'normal'))!;
  return e.glyphIndexOf(cp)!.toString(16).toUpperCase().padStart(4, '0');
}

/** The TJ adjustment between the first and second glyph, 0 when none is written. */
function adjustmentAfterFirst(tj: (string | number)[]): number {
  const first = tj[0] as string;
  if (first.length > 4) return 0;
  return typeof tj[1] === 'number' ? tj[1] : 0;
}

const GRADIENT = {
  kind: 'linear-gradient' as const,
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000' },
    { offset: 1, color: '#0000ff' },
  ],
};

/** One text object, invisible, followed by the glyphs' outlines painted as paths: filled, or shaded under a clip. */
function expectOutlinedInk(content: string, paint: RegExp = /\nf\n/): void {
  expect(tjOf(content)).toHaveLength(1);
  expect([...content.matchAll(/\n3 Tr\n/g)]).toHaveLength(1);
  const after = content.slice(content.indexOf('\nET\n'));
  expect(after).toMatch(/ [lc]\n/);
  expect(after).toMatch(paint);
}

const layoutOpts = { maxWidth: Infinity, lineHeight: 1.2, align: 'left' as const, direction: 'ltr' as const };

describe('writeText', () => {
  it('lays text out with the options drawText uses and writes it as TJ in the embedded font', async () => {
    const runs = [run('Hi')];
    const { s, content, skipped } = await render(textCmd(runs));
    const laid = layoutRuns(runs, layoutOpts);
    const [h, i] = laid.lines[0].glyphs;
    expect(skipped).toEqual([]);
    const bt = content.slice(content.indexOf('BT\n'), content.indexOf('\nET') + 3).split('\n');
    expect(bt[0]).toBe('BT');
    expect(bt[1]).toBe('/F1 1 Tf');
    expect(bt[2]).toBe(`${SIZE} 0 0 -${SIZE} ${num(10 + h.x)} ${num(30 + h.baselineY)} Tm`);
    expect(bt.at(-1)).toBe('ET');
    const tj = tjOf(content)[0].filter((t) => typeof t === 'string').join('');
    expect(tj).toBe((await gidHex(0x48)) + (await gidHex(0x69)));
    expect(i.x).toBeGreaterThan(h.x);
    expect(content).toContain(`${num(0x33 / 255)} ${num(0x66 / 255)} ${num(0x99 / 255)} rg`);
    expect(s).toMatch(/\/Font <<\/F1 \d+ 0 R>>/);
    expect(s).toContain('/Subtype /Type0');
  });

  it('corrects each glyph to the layout step with TJ adjustments', async () => {
    const base = adjustmentAfterFirst(tjOf((await render(textCmd([run('Hi')]))).content)[0]);
    _resetLayoutCacheForTests();
    const spaced = adjustmentAfterFirst(tjOf((await render(textCmd([run('Hi', { letterSpacing: 5 })]))).content)[0]);
    expect(spaced - base).toBeCloseTo(-5000 / SIZE, 3);
  });

  it('shifts by verticalAlign as drawText does', async () => {
    const runs = [run('Hi')];
    const { content } = await render(textCmd(runs, { height: 100, verticalAlign: 'center' }));
    const laid = layoutRuns(runs, layoutOpts);
    const y = 30 + verticalAlignOffset('center', 100, laid.bounds.height) + laid.lines[0].baselineY;
    expect(verticalAlignOffset('center', 100, laid.bounds.height)).toBeGreaterThan(0);
    expect(content).toMatch(new RegExp(` ${num(y)} Tm\n`));
  });

  it('draws a glyph the face cannot embed as its outline', async () => {
    const { s, content, skipped } = await render(textCmd([run('H')]), { ...registryFontSource, embedding: async () => null });
    expect(skipped).toEqual([]);
    expect(content).not.toContain('BT');
    expect(content).toMatch(/ l\n/);
    expect(content).toMatch(/\nf\n/);
    expect(s).not.toContain('/Font');
  });

  it('paints the glyphs after an outline-drawn one over it, in a text object of their own', async () => {
    const fonts: PdfFontSource = {
      ...registryFontSource,
      embedding: async (family, weight, style) => {
        const e = await registryFontSource.embedding(family, weight, style);
        return e && { ...e, glyphIndexOf: (cp: number) => (cp === 0x42 ? null : e.glyphIndexOf(cp)) };
      },
    };
    const { content, skipped } = await render(textCmd([run('ABA', { letterSpacing: -6 })]), fonts);
    expect(skipped).toEqual([]);
    expect(tjOf(content)).toHaveLength(2);
    const fill = content.indexOf('\nf\n');
    expect(fill).toBeGreaterThan(content.indexOf('\nBT\n'));
    expect(content.lastIndexOf('\nBT\n')).toBeGreaterThan(fill);
  });

  it('writes the rest of a text command beside a run at size 0, which draws nothing', async () => {
    const { content, skipped } = await render(textCmd([run('Hi'), run('X', { fontSize: 0 })]));
    expect(skipped).toEqual([]);
    expect(tjOf(content)).toHaveLength(1);
  });

  it('draws no digit of a keycap emoji, whose color glyph it leaves out', async () => {
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 16, descent: 4 }),
      rasterize: () => ({ width: 10, height: 12, alpha: new Uint8ClampedArray(120).fill(255), left: 0, top: 12, advance: 12 }),
      rasterizeColor: () => ({ width: 20, height: 20, rgba: new Uint8ClampedArray(1600).fill(255), left: 0, top: 16, advance: 20 }),
    });
    try {
      const { content, skipped } = await render(textCmd([run('A1\uFE0F\u20E3')]));
      expect(tjOf(content).flat()).toEqual([await gidHex(0x41)]);
      expect(skipped.map((k) => k.detail.slice(0, 6))).toContain('U+20E3');
    } finally {
      _resetDynamicFontsForTests();
      _resetFallbackForTests();
    }
  });

  describe('a color glyph', () => {
    const keycap = () => textCmd([run('A1\uFE0F\u20E3')]);
    const pixels = (rect: { width: number; height: number }, scale: number) => {
      const [width, height] = [Math.ceil(rect.width * scale), Math.ceil(rect.height * scale)];
      return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
    };
    beforeEach(() => {
      __setGlyphRasterizerForTests({
        faceMetrics: () => ({ ascent: 16, descent: 4 }),
        rasterize: () => ({ width: 10, height: 12, alpha: new Uint8ClampedArray(120).fill(255), left: 0, top: 12, advance: 12 }),
        rasterizeColor: () => ({ width: 20, height: 20, rgba: new Uint8ClampedArray(1600).fill(255), left: 0, top: 16, advance: 20 }),
      });
    });
    afterEach(() => {
      _resetDynamicFontsForTests();
      _resetFallbackForTests();
    });

    it('is drawn through the raster hook, with no other glyph inked, and reported as rastered rather than skipped', async () => {
      const unhooked = await render(keycap());
      const colorSkips = unhooked.skipped.filter((k) => k.kind === 'glyph');
      expect(colorSkips.length).toBeGreaterThan(0);
      const rasterize = vi.fn(async (_cmds: readonly DrawCommand[], rect: { width: number; height: number }, scale: number) => pixels(rect, scale));
      const { bytes, skipped } = await writePdf([{ width: 300, height: 200, commands: [keycap()] }], { fonts: registryFontSource, compress: false, rasterize });
      const s = latin1(bytes);
      expect(rasterize).toHaveBeenCalledTimes(1);
      const [[cmds]] = rasterize.mock.calls as unknown as [[DrawCommand[]]];
      expect(cmds).toMatchObject([{ kind: 'group', children: [{ kind: 'text', inkCells: [[3, 4]] }] }]);
      expect(s).toContain('/Subtype /Image');
      expect(tjOf(s.slice(s.indexOf('stream\n') + 7)).flat()).toContain(await gidHex(0x41));
      expect(skipped.filter((k) => k.kind === 'glyph').length).toBeLessThan(colorSkips.length);
      expect(skipped.some((k) => k.kind === 'font' && k.detail.includes('drawn as an image'))).toBe(true);
    });

    it('stays out of a later composite\'s backdrop when its raster fails, as the page leaves it out', async () => {
      const ground: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 300, height: 200 }, fill: { paint: { color: '#0000ff' } } };
      const cut: DrawCommand = { kind: 'group', composite: 'destination-out', children: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 }, fill: { paint: { color: '#ff0000' } } }] };
      const calls: DrawCommand[][] = [];
      // The text's own raster fails; the composite's succeeds.
      const rasterize = async (cmds: readonly DrawCommand[], rect: { width: number; height: number }, scale: number) => {
        calls.push([...cmds]);
        if (calls.length === 1) throw new Error('no color');
        return pixels(rect, scale);
      };
      const text = keycap();
      const { skipped } = await writePdf([{ width: 300, height: 200, commands: [ground, text, cut] }], { fonts: registryFontSource, compress: false, rasterize });
      expect(skipped.some((k) => k.detail.includes('raster failed'))).toBe(true);
      expect(calls).toHaveLength(2);
      const backdrop = calls[1]!;
      // The backdrop's text inks only the letter the page holds, the glyph it lost laid out unpainted.
      expect(backdrop).toHaveLength(3);
      expect(backdrop[1]).toMatchObject({ kind: 'text', inkCells: [[0, 1]] });
      expect(backdrop).not.toContain(text);
    });
  });

  it('shades a gradient over the whole of a glyph whose outline reaches past its slot', async () => {
    const swash: PdfFontSource = { ...registryFontSource, outline: () => 'M0 0 L4 0 L4 -0.5 Z' };
    const { content } = await render(textCmd([run('H', { fill: { paint: GRADIENT } })]), swash);
    const [x, , width] = content.match(/^(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re$/m)!.slice(1).map(Number);
    expect(x + width).toBeGreaterThanOrEqual(10 + 4 * SIZE);
  });

  it('reports an outline source that throws with its error, not as a missing glyph', async () => {
    const fonts: PdfFontSource = {
      embedding: async () => null,
      outline: () => {
        throw new Error('broken source');
      },
    };
    const { content, skipped } = await render(textCmd([run('H')]), fonts);
    expect(content).not.toMatch(/\nf\n/);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].detail).toContain('U+0048');
    expect(skipped[0].detail).toContain('broken source');
    expect(skipped[0].detail).not.toContain('no glyph to draw');
  });

  it('winds an outline-drawn glyph positive, as textToPath does, whichever way its face winds it', async () => {
    const source = (d: string): PdfFontSource => ({ embedding: async () => null, outline: () => d });
    const area = async (d: string) => {
      const { content } = await render(textCmd([run('H')]), source(d));
      const pts = [...content.matchAll(/^(-?[\d.]+) (-?[\d.]+) [ml]$/gm)].map((m) => [Number(m[1]), Number(m[2])]);
      let a = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        a += x0 * y1 - x1 * y0;
      }
      return a;
    };
    const one = await area('M0 0 L0.5 0 L0.5 -0.5 L0 -0.5 Z');
    const other = await area('M0 0 L0 -0.5 L0.5 -0.5 L0.5 0 Z');
    expect(one).not.toBe(0);
    expect(Math.sign(other)).toBe(Math.sign(one));
  });

  it('places an outline-drawn glyph at its pen, sheared for synthetic italic', async () => {
    await registerAtlas('faux');
    const runs = [run('H', { fontFamily: 'faux', fontStyle: 'italic' })];
    const style = { fontFamily: 'faux', fontSize: SIZE };
    const { content } = await render(textCmd(runs, { style }), { ...registryFontSource, embedding: async () => null });
    const g = layoutRuns(runs, layoutOpts).lines[0].glyphs[0];
    expect(g.resolved.synthetic.italic).toBe(true);
    const em = pathFromD(registryFontSource.outline('faux', 400, 'normal', 0x48)!);
    if (em.kind !== 'polygon') throw new Error('expected a polygon');
    // The first point above the baseline, where the shear moves it.
    let k = 0;
    while (!(em.coords[k + 1] < 0)) k += 2;
    const [ex, ey] = [em.coords[k], em.coords[k + 1]];
    const tan = Math.tan(SYNTHETIC_ITALIC_RADIANS);
    const x = 10 + g.x + (ex - ey * tan) * SIZE;
    const y = 30 + g.baselineY + ey * SIZE;
    expect(content).toMatch(new RegExp(`\n${num(x)} ${num(y)} [ml]\n`));
  });

  it('strokes synthetic italic from outlines while keeping embedded text selectable', async () => {
    await registerAtlas('faux');
    const stroke = { paint: { color: '#ff0000' }, width: 2 };
    const { content } = await render(textCmd([run('H', { fontFamily: 'faux', fontStyle: 'italic', stroke })]));
    expectOutlinedInk(content);
  });

  it('strokes an outline-drawn synthetic italic glyph upright, then shears glyph and stroke together', async () => {
    await registerAtlas('faux');
    const stroke = { paint: { color: '#ff0000' }, width: 2 };
    const runs = [run('H', { fontFamily: 'faux', fontStyle: 'italic', stroke })];
    const style = { fontFamily: 'faux', fontSize: SIZE };
    const { content } = await render(textCmd(runs, { style }), { ...registryFontSource, embedding: async () => null });
    const g = layoutRuns(runs, layoutOpts).lines[0].glyphs[0];
    const tan = Math.tan(SYNTHETIC_ITALIC_RADIANS);
    expect(content).toContain('1 0 0 rg\n');
    const em = pathFromD(registryFontSource.outline('faux', 400, 'normal', 0x48)!);
    if (em.kind !== 'polygon') throw new Error('expected a polygon');
    let k = 0;
    while (!(em.coords[k + 1] < 0)) k += 2;
    const [ex, ey] = [em.coords[k], em.coords[k + 1]];
    const [x, y] = [10 + g.x + (ex - ey * tan) * SIZE, 30 + g.baselineY + ey * SIZE];
    const pts = [...content.matchAll(/^(-?[\d.]+) (-?[\d.]+) [ml]$/gm)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts.some(([px, py]) => Math.abs(px - x) < 1e-3 && Math.abs(py - y) < 1e-3)).toBe(true);
  });

  it('keeps the gradient coordinates in the text frame when stroking synthetic italic', async () => {
    await registerAtlas('faux');
    const runs = [run('H', { fontFamily: 'faux', fontStyle: 'italic', stroke: { paint: GRADIENT, width: 2 } })];
    const { content } = await render(textCmd(runs), { ...registryFontSource, embedding: async () => null });
    expect(content.match(/ cm\n/g)).toHaveLength(1);
    expect(content).toContain(' sh\n');
  });

  it('writes a narrow no-break space as its glyph where the face has one', async () => {
    const fonts: PdfFontSource = {
      ...registryFontSource,
      embedding: async (family, weight, style) => {
        const e = await registryFontSource.embedding(family, weight, style);
        return e && { ...e, glyphIndexOf: (cp: number) => e.glyphIndexOf(cp === 0x202f ? 0x20 : cp) };
      },
    };
    const { content, skipped } = await render(textCmd([run('a\u202F:')]), fonts);
    expect(skipped).toEqual([]);
    const hex = tjOf(content).flat().filter((t) => typeof t === 'string').join('');
    expect(hex).toHaveLength(12);
  });

  it('writes a space as its glyph, so a reader copies the word break', async () => {
    const { content, skipped } = await render(textCmd([run('Hello World')]));
    expect(skipped).toEqual([]);
    const hex = tjOf(content)[0].filter((t) => typeof t === 'string').join('');
    const space = await gidHex(0x20);
    const glyphs = hex.match(/.{4}/g)!;
    expect(glyphs).toHaveLength(11);
    expect(glyphs[5]).toBe(space);
  });

  it('leaves out and reports a character no source can draw, keeping the rest as text', async () => {
    const { content, skipped } = await render(textCmd([run('A😀B')]));
    const tj = tjOf(content)[0].filter((t) => typeof t === 'string').join('');
    expect(tj).toBe((await gidHex(0x41)) + (await gidHex(0x42)));
    expect(skipped).toHaveLength(1);
    expect(skipped[0].kind).toBe('glyph');
    expect(skipped[0].detail).toContain('U+1F600');
    expect(content).not.toContain('<0000>');
  });

  it('strokes a run with a stroke using text render mode 2 or 1', async () => {
    const stroke = { paint: { color: '#ff0000' }, width: 2 };
    const both = (await render(textCmd([run('H', { stroke })]))).content;
    expect(both).toContain('\n2 Tr\n');
    expect(both).toContain('1 0 0 RG');
    expect(both).toContain('\n2 w\n');
    _resetLayoutCacheForTests();
    const only = (await render(textCmd([run('H', { stroke, fill: null })]))).content;
    expect(only).toContain('\n1 Tr\n');
    expect(only).not.toMatch(/ rg\n/);
  });

  it('writes a text stroke dash, and writes one too fine for its glyphs as solid, as the renderer does', async () => {
    const dashed = async (dash: number[]) => {
      _resetLayoutCacheForTests();
      return (await render(textCmd([run('H', { stroke: { paint: { color: '#ff0000' }, width: 2, dash } })]))).content;
    };
    expect(await dashed([2, 1])).toContain('\n[2 1] 0 d\n');
    const fine = await dashed([1e-4, 1e-4]);
    expect(fine).toContain('\n2 Tr\n');
    expect(fine).not.toMatch(/ d\n/);
  });

  it('draws no marker heads on the glyph outlines of an outlined stroke, as the renderer draws none', async () => {
    const stroke = { paint: { color: '#ff0000' }, width: 2, align: 'inner' as const };
    const plain = (await render(textCmd([run('H', { stroke })]))).content;
    _resetLayoutCacheForTests();
    const marked = (await render(textCmd([run('H', { stroke: { ...stroke, markerMid: 'dot' } })]))).content;
    expect(marked).toBe(plain);
  });

  it('fills a run but draws no stroke for a non-finite dash, as the renderer does', async () => {
    const { content, skipped } = await render(textCmd([run('H', { stroke: { paint: { color: '#ff0000' }, width: 2, dash: [2, NaN] } })]));
    expect(content).not.toContain('\n2 Tr\n');
    expect(content).not.toContain('1 0 0 RG');
    expect(content).toContain(' TJ\n');
    expect(skipped).toEqual([]);
  });

  it('keeps a text stroke dashed when each glyph is under the dash cap and only their sum is over it', async () => {
    const d = registryFontSource.outline('sans-serif', 400, 'normal', 'H'.charCodeAt(0))!;
    const length = dashRunLength(transformPath(pathFromD(d), [SIZE, 0, 0, SIZE, 0, 0]));
    // An [on, off] dash of v cuts a line of this length into length / v runs: 60% of the cap per H.
    const v = length / (0.6 * MAX_DASH_RUNS);
    const stroke = { paint: { color: '#ff0000' }, width: 2, dash: [v, v] };
    expect((await render(textCmd([run('HHHH', { stroke })]))).content).toMatch(/\] 0 d\n/);
  });

  it('strokes each glyph from its outline when the dash cap turns only the longer ones solid', async () => {
    const d = registryFontSource.outline('sans-serif', 400, 'normal', 'H'.charCodeAt(0))!;
    const length = dashRunLength(transformPath(pathFromD(d), [SIZE, 0, 0, SIZE, 0, 0]));
    // 150% of the cap on an H, and under it on a period, which is far shorter.
    const v = length / (1.5 * MAX_DASH_RUNS);
    const stroke = { paint: { color: '#ff0000' }, width: 2, dash: [v, v] };
    const { content } = await render(textCmd([run('H.', { stroke })]));
    expect(content).not.toContain('\n2 Tr\n');
    expect(content).toContain('\n3 Tr\n');
    expect(content).toMatch(/\] [\d.]+ d\n/);
  });

  it('fakes bold with render mode 2 at the offset syntheticBoldOffset gives, and italic with a skewed Tm', async () => {
    await registerAtlas('faux');
    const style = { fontFamily: 'faux', fontSize: SIZE };
    const bold = (await render(textCmd([run('H', { fontFamily: 'faux', fontWeight: 700 })], { style }))).content;
    const resolved: ResolveResult = {
      entry: null,
      source: 'atlas',
      resolved: { family: 'faux', weight: 400, style: 'normal' },
      synthetic: { bold: true, italic: false },
    };
    const offset = syntheticBoldOffset(resolved)!;
    expect(offset.growth).toBeGreaterThan(0);
    expect(bold).toContain('\n2 Tr\n');
    // The growth is per side and a stroke straddles the edge, so it is twice as wide.
    expect(bold).toContain(`\n${num(2 * offset.growth * SIZE)} w\n`);
    expect(bold).toContain('\n0 j\n');
    // growRegion bevels a corner whose miter runs past 4 times the growth, which is PDF's M.
    expect(bold).toContain('\n4 M\n');

    _resetLayoutCacheForTests();
    const italic = (await render(textCmd([run('H', { fontStyle: 'italic' })]))).content;
    // Above the baseline (glyph y up, local y down) a glyph leans toward +x, as the renderer shears it.
    const c = num(SIZE * Math.tan(SYNTHETIC_ITALIC_RADIANS));
    expect(italic).toMatch(new RegExp(`\n${SIZE} 0 ${c} -${SIZE} [\\d.]+ [\\d.]+ Tm\n`));
    expect(Number(c)).toBeGreaterThan(0);
  });

  it('draws underline and strikethrough as filled rules', async () => {
    const { content } = await render(textCmd([run('Hi', { underline: true, strikethrough: true })]));
    const after = content.slice(content.indexOf('\nET\n'));
    expect([...after.matchAll(/ re\nf\n/g)]).toHaveLength(2);
    expect(after).toContain(`${num(0x33 / 255)} ${num(0x66 / 255)} ${num(0x99 / 255)} rg`);
  });

  it('clips to the glyphs and shades them for a gradient fill', async () => {
    const paint = {
      kind: 'linear-gradient' as const,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 0 },
      stops: [
        { offset: 0, color: '#ff0000' },
        { offset: 1, color: '#0000ff' },
      ],
    };
    const { s, content } = await render(textCmd([run('Hi', { fill: { paint } })]));
    const tr = content.indexOf('\n7 Tr\n');
    const et = content.indexOf('\nET\n');
    const sh = content.indexOf(' sh\n');
    expect(tr).toBeGreaterThan(0);
    expect(et).toBeGreaterThan(tr);
    expect(sh).toBeGreaterThan(et);
    expect(content.slice(0, tr)).toMatch(/\nq\n/);
    expect(content.slice(sh)).toMatch(/\nQ\n/);
    expect(s).toContain('/ShadingType 2');
  });

  it('writes a stroked gradient run as one text object, stroking its outlines', async () => {
    const stroke = { paint: { color: '#ff0000' }, width: 2 };
    const { content } = await render(textCmd([run('Hi', { fill: { paint: GRADIENT }, stroke })]));
    expect(tjOf(content)).toHaveLength(1);
    expect(content).toContain('\n7 Tr\n');
    const after = content.slice(content.indexOf(' sh\n'));
    expect(after).toContain('1 0 0 RG');
    expect(after).toMatch(/\nS\n/);
  });

  it('paints outlined ink under invisible text where a text mode cannot match the renderer', async () => {
    const inner = { paint: { color: '#ff0000' }, width: 2, align: 'inner' as const };
    expectOutlinedInk((await render(textCmd([run('H', { stroke: inner })]))).content);
    _resetLayoutCacheForTests();
    expectOutlinedInk((await render(textCmd([run('H', { stroke: { paint: GRADIENT, width: 2 } })]))).content);
  });

  it('paints the fills of overlapping outlined glyphs before any stroke', async () => {
    const stroke = { paint: { color: '#ff0000' }, width: 2, align: 'inner' as const };
    const { content } = await render(textCmd([run('HH', { letterSpacing: -10, stroke })]));
    const lastFill = content.lastIndexOf('0.2 0.4 0.6 rg');
    const firstStroke = content.indexOf('1 0 0 rg');
    expect(lastFill).toBeGreaterThan(-1);
    expect(firstStroke).toBeGreaterThan(lastFill);
  });

  it('strokes a trimmed run from its outlines, so an empty window draws no line', async () => {
    const stroke = { paint: { color: '#ff0000' }, width: 2, trim: { start: 0.5, end: 0.5 } };
    const { content } = await render(textCmd([run('H', { stroke })]));
    expect(content).not.toContain('\n2 Tr\n');
    expect(content).not.toMatch(/\nS\n/);
  });

  describe('in an embedded face whose font source gives no outlines', () => {
    const NO_OUTLINES: PdfFontSource = { ...registryFontSource, outline: () => null };
    const RED = { paint: { color: '#ff0000' }, width: 2 };
    /** The page as written with no outlines, which must be the page written with them. */
    const same = async (cmd: () => TextDrawCommand): Promise<string> => {
      const given = await render(cmd());
      _resetLayoutCacheForTests();
      const none = await render(cmd(), NO_OUTLINES);
      expect(none.skipped).toEqual([]);
      expect(none.content).toBe(given.content);
      return none.content;
    };

    it('strokes a gradient fill', async () => {
      const content = await same(() => textCmd([run('Hi', { fill: { paint: GRADIENT }, stroke: RED })]));
      expect(tjOf(content)).toHaveLength(1);
      const after = content.slice(content.indexOf(' sh\n'));
      expect(after).toContain('1 0 0 RG');
      expect(after).toMatch(/\nS\n/);
    });

    it('paints translucent faked bold', async () => {
      await registerAtlas('faux');
      const over = { fontFamily: 'faux', fontWeight: 700, fill: { paint: { color: '#336699', opacity: 0.5 } } };
      expectOutlinedInk(await same(() => textCmd([run('Hi \u00e9', over)], { style: { fontFamily: 'faux', fontSize: SIZE } })));
    });

    it('holds a dash to the renderer\'s cap, by the length of each glyph as embedded', async () => {
      const d = registryFontSource.outline('sans-serif', 400, 'normal', 'H'.charCodeAt(0))!;
      const length = dashRunLength(transformPath(pathFromD(d), [SIZE, 0, 0, SIZE, 0, 0]));
      const dashed = (text: string, v: number) => same(() => textCmd([run(text, { stroke: { ...RED, dash: [v, v] } })]));
      const fine = await dashed('H', length / (1.5 * MAX_DASH_RUNS));
      expect(fine).toContain('\n2 Tr\n');
      expect(fine).not.toMatch(/ d\n/);
      expect(await dashed('H', length / (0.6 * MAX_DASH_RUNS))).toMatch(/\] 0 d\n/);
      // One glyph over the cap beside one under it: the two are stroked apart.
      expect(await dashed('H.', length / (1.5 * MAX_DASH_RUNS))).toContain('\n3 Tr\n');
    });

    it('strokes inside its edge, turned, leaning, or on several lines', async () => {
      await registerAtlas('faux');
      const inner = { ...RED, align: 'inner' as const };
      const faux = { fontFamily: 'faux', stroke: inner };
      expectOutlinedInk(await same(() => textCmd([run('H', { stroke: inner })])));
      await same(() => textCmd([run('Hi', { ...faux, fontStyle: 'italic' }), run('\nyo', { ...faux, rotate: 40 })]));
    });

    it('shades a gradient over the whole of a glyph', async () => {
      await same(() => textCmd([run('Hi there', { fill: { paint: GRADIENT } })]));
    });

    it('strokes when the source throws, too', async () => {
      const throws: PdfFontSource = { ...registryFontSource, outline: () => { throw new Error('broken source'); } };
      const inner = { ...RED, align: 'inner' as const };
      const { content, skipped } = await render(textCmd([run('H', { stroke: inner })]), throws);
      expectOutlinedInk(content);
      expect(skipped).toEqual([]);
    });
  });

  it('reports no skip for a space when the text is drawn from outlines', async () => {
    const inner = { paint: { color: '#ff0000' }, width: 2, align: 'inner' as const };
    const outlined = await render(textCmd([run('Hi There', { stroke: inner })]));
    expectOutlinedInk(outlined.content);
    expect(outlined.skipped).toEqual([]);
    _resetLayoutCacheForTests();
    const fallback = await render(textCmd([run('Hi There')]), { ...registryFontSource, embedding: async () => null });
    expect(fallback.content).not.toContain('BT');
    expect(fallback.skipped).toEqual([]);
  });

  it('paints faked bold as outlined ink with a stroke, a gradient, or below full opacity', async () => {
    await registerAtlas('faux');
    const style = { fontFamily: 'faux', fontSize: SIZE };
    const bold = { fontFamily: 'faux', fontWeight: 700 };
    const cases: [Partial<ResolvedRun>, RegExp][] = [
      [{ stroke: { paint: { color: '#ff0000' }, width: 2 } }, /\nf\n[\s\S]*\nS\n/],
      [{ fill: { paint: GRADIENT } }, /\nW\nn\n[\s\S]* sh\n/],
      [{ fill: { paint: { color: '#336699', opacity: 0.5 } } }, /\nf\n/],
    ];
    for (const [over, paint] of cases) {
      _resetLayoutCacheForTests();
      expectOutlinedInk((await render(textCmd([run('H', { ...bold, ...over })], { style }))).content, paint);
    }
  });

  it('drops only the text of a text layer that holds a non-finite coordinate', async () => {
    const texts = [textCmd([run('A')]), textCmd([run('B')], { x: NaN }), textCmd([run('C')], { y: 60 })];
    const { bytes, skipped } = await writePdf([{ width: 300, height: 200, commands: [{ kind: 'text-layer', texts }] }], { fonts: registryFontSource, compress: false });
    const content = latin1(bytes);
    expect(content.match(/\bBT\n/g)).toHaveLength(2);
    expect(skipped.map((s) => s.detail)).toEqual(['text has a non-finite coordinate']);
  });

  it('draws nothing for faked bold with no fill and a stroke whose dash is non-finite', async () => {
    await registerAtlas('faux');
    const over = { fill: undefined, stroke: { paint: { color: '#ff0000' }, width: 2, dash: [NaN, 2] } };
    const { content, skipped } = await render(textCmd([run('H', { fontFamily: 'faux', fontWeight: 700, ...over })], { style: { fontFamily: 'faux', fontSize: SIZE } }));
    expect(content).not.toMatch(/\n(f|S|Tj|TJ)\n/);
    expect(skipped).toEqual([]);
  });
});
