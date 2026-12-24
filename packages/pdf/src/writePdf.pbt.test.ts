/**
 * Property tests of the whole writer: any draw commands, finite or not, give a file whose xref points at
 * every object, whose references all resolve, and whose content streams hold only well-formed operators
 * with operands in range, balanced q/Q, and resources the stream names.
 */
import { deflateSync } from 'node:zlib';
import * as fc from 'fast-check';
import { afterAll, describe, expect, it } from 'vitest';
import { type DrawCommand, registerTexture, unregisterTexture } from '@weasel-js/renderer';
import { checkPdf } from './pdfCheck.fixture';
import { commands, coord, fakeImage, readFakePixels, runs, tally, texturePaint, timeoutFor, wildCoord } from './pbt.fixture';
import { NO_FONTS } from './testing/noFonts';
import { type PdfPage, writePdfWith, type WritePdfOptions } from './writePdf';

const RUNS = 120;
const texture = registerTexture((await fc.sample(fakeImage, { numRuns: 1, seed: 7 }))[0] as unknown as ImageBitmap);
afterAll(() => unregisterTexture(texture));
const fills = texturePaint(texture.id);
const zlib = async (d: Uint8Array) => new Uint8Array(deflateSync(d));

const page = (cmds: fc.Arbitrary<DrawCommand[]>) =>
  fc.record({
    width: fc.integer({ min: 1, max: 600 }),
    height: fc.integer({ min: 1, max: 600 }),
    commands: cmds,
  });

const options: fc.Arbitrary<Partial<WritePdfOptions>> = fc.record({
  compress: fc.boolean(),
  title: fc.option(fc.string({ unit: 'binary', maxLength: 12 }), { nil: undefined }),
  lang: fc.option(fc.constantFrom('en', 'de-CH', 'ar', '(x)'), { nil: undefined }),
});

/** Where in its round of calls `fakeRasterize` starts, or none for no hook. */
const hook = fc.option(fc.nat({ max: 7 }), { nil: undefined });

/**
 * A `rasterize` that fails one call in four, by throwing or by a wrong pixel count. A host may answer at any
 * size, so the pixels are few.
 */
function fakeRasterize(count: (what: string) => void, start: number): NonNullable<WritePdfOptions['rasterize']> {
  let calls = start;
  return async (_commands, rect, scale) => {
    const n = calls++;
    const [width, height] = [rect.width, rect.height].map((v) => Math.min(8, Math.max(1, Math.round(v * scale))));
    if (n % 8 === 3) count('raster threw');
    if (n % 8 === 3) throw new Error('no gl');
    count(n % 8 === 7 ? 'raster malformed' : 'raster drawn');
    return { width: width!, height: height!, data: new Uint8ClampedArray(n % 8 === 7 ? 3 : width! * height! * 4).fill(40 * n) };
  };
}

/** Every number `v` holds, at any depth. */
function numbersIn(v: unknown): number[] {
  if (typeof v === 'number') return [v];
  return typeof v === 'object' && v !== null ? Object.values(v).flatMap(numbersIn) : [];
}

/** How many gradients `cmds` fill or stroke with that hold a number that is not finite. */
function wildGradients(cmds: readonly DrawCommand[]): number {
  return cmds.reduce((n, c) => {
    if (c.kind === 'group') return n + wildGradients(c.children);
    if (c.kind !== 'path') return n;
    const wild = [c.fill?.paint, c.stroke?.paint].filter((p) => p?.kind?.endsWith('-gradient') && !numbersIn(p).every(Number.isFinite));
    return n + wild.length;
  }, 0);
}

async function write(pages: PdfPage[], opts: Partial<WritePdfOptions>) {
  return writePdfWith(pages, { fonts: NO_FONTS, readPixels: readFakePixels, ...opts }, zlib);
}

describe('writePdf', () => {
  it('writes a well-formed file for any finite drawing, and drops nothing as non-finite', async () => {
    const seen = tally();
    await fc.assert(
      fc.property(fc.array(page(commands(coord, 2, fills)), { minLength: 1, maxLength: 2 }), options, hook, async (pages, opts, start) => {
        const { bytes, skipped } = await write(pages, { ...opts, ...(start !== undefined && { rasterize: fakeRasterize(seen.count, start) }) });
        for (const what of ['effects', 'composite', 'color matrix']) if (skipped.some((k) => k.detail.includes(what))) seen.count(`${what} ${start === undefined ? 'unhooked' : 'failed'}`);
        const { seen: s } = checkPdf(bytes);
        expect(skipped.filter((k) => k.detail.includes('non-finite'))).toEqual([]);
        if (s.forms) seen.count('form');
        if (s.images) seen.count('image');
        if (s.shadings) seen.count('shading');
        if (s.patterns) seen.count('pattern');
        for (const op of ['S', 'f', 'f*', 'W', 'W*', 'd', 'sh', 'Do', 'cm']) if (s.ops.has(op)) seen.count(op);
      }),
      runs(RUNS),
    );
    for (const what of ['form', 'image', 'shading', 'pattern', 'S', 'f', 'f*', 'W', 'W*', 'd', 'sh', 'Do', 'cm', 'raster drawn', 'effects unhooked', 'composite unhooked']) seen.atLeast(what, 5);
    for (const what of ['raster threw', 'raster malformed', 'effects failed', 'composite failed', 'color matrix unhooked']) seen.atLeast(what, 1);
  }, timeoutFor(RUNS, 400));

  it('writes a well-formed file when coordinates are not finite, dropping and reporting the commands that hold them', async () => {
    const seen = tally();
    await fc.assert(
      fc.property(fc.array(page(commands(wildCoord, 2, texturePaint(texture.id, wildCoord))), { minLength: 1, maxLength: 2 }), options, hook, async (pages, opts, start) => {
        const { bytes, skipped } = await write(pages, { ...opts, ...(start !== undefined && { rasterize: fakeRasterize(seen.count, start) }) });
        checkPdf(bytes);
        if (pages.some((p) => wildGradients(p.commands) > 0)) seen.count('non-finite gradient');
        if (skipped.some((k) => k.detail.includes('non-finite'))) seen.count('dropped');
        else seen.count('kept');
      }),
      runs(RUNS),
    );
    seen.atLeast('dropped', 5);
    seen.atLeast('kept', 5);
    seen.atLeast('non-finite gradient', 1);
    seen.atLeast('raster drawn', 5);
  }, timeoutFor(RUNS, 400));
});
