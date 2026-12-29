/** A command dropped for a non-finite number leaves nothing of itself in the file, and breaks nothing later commands share. */
import { loadFontOutlines, registerFontOutlines } from '@weasel-js/font';
import { _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import type { CommandPaint } from '@weasel-js/paint';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkPdf } from './pdfCheck.fixture';
import { Name, Ref, isDict } from './pdfReader.fixture';
import { PdfObjects } from './objects';
import { registryFontSource } from './fonts/fontSource';
import { NO_FONTS } from './testing/noFonts';
import { type WritePdfOptions, writePdf } from './writePdf';

async function write(commands: DrawCommand[], opts: Partial<WritePdfOptions> = {}) {
  const { bytes, skipped } = await writePdf([{ width: 200, height: 100, commands }], {
    fonts: NO_FONTS,
    compress: false,
    readPixels: (img) => ({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.width * img.height * 4).fill(200) }),
    ...opts,
  });
  return { ...checkPdf(bytes), skipped };
}

const rect = { kind: 'rect', x: 10, y: 10, width: 40, height: 40 } as const;
const conic: CommandPaint = { kind: 'conic-gradient', center: { x: 5, y: 10 }, angle: 0, units: 'local', stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }] };
const bitmap = { width: 2, height: 2 } as unknown as ImageBitmap;

afterEach(() => {
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
});

describe('a command dropped for a non-finite number', () => {
  it('takes the objects and resource names it finished with it', async () => {
    const empty = await write([]);
    const dropped = await write([{ kind: 'path', path: rect, fill: { paint: conic }, stroke: { paint: { color: '#000' }, width: NaN } }]);
    expect(dropped.skipped.map((s) => s.detail)).toEqual(['path has a non-finite coordinate']);
    expect(dropped.pdf.objects.size).toBe(empty.pdf.objects.size);
    expect(dropped.seen.shadings).toBe(0);
  });

  it('takes an image it embedded, and a later command embeds it again', async () => {
    const sprites = new Float32Array([0, 0, 10, 10, 0, 0, 1, 1, 1, NaN, 0, 10, 10, 0, 0, 1, 1, 1]);
    const alone = await write([{ kind: 'sprites', image: bitmap, sprites }]);
    expect(alone.seen.images).toBe(0);
    const later: DrawCommand = { kind: 'image', image: bitmap, x: 0, y: 0, width: 10, height: 10 };
    const after = await write([{ kind: 'sprites', image: bitmap, sprites }, later]);
    const only = await write([later]);
    expect(after.pdf.objects.size).toBe(only.pdf.objects.size);
    expect(after.seen.images).toBe(only.seen.images);
  });

  it('leaves a face a later command draws with pointing at its font', async () => {
    const buf = readFileSync(resolve(import.meta.dirname, '../../../assets/fonts/inter/inter.ttf'));
    const bytes = new ArrayBuffer(buf.byteLength);
    new Uint8Array(bytes).set(buf);
    registerFontOutlines('pdf-rollback', {}, bytes);
    await loadFontOutlines('pdf-rollback', {});
    const text = (x: number): TextDrawCommand => ({
      kind: 'text', x, y: 30, style: { fontFamily: 'pdf-rollback', fontSize: 20 },
      runs: [{
        text: 'Hi', fontFamily: 'pdf-rollback', fontSize: 20, fontWeight: 400, fontStyle: 'normal',
        fill: { paint: { color: '#000000' } }, letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
      }],
    });
    const { pdf } = await write([text(NaN), { kind: 'path', path: rect, fill: { paint: conic } }, text(10)], { fonts: registryFontSource });
    const fonts = [...pdf.objects.values()].map((o) => o.value)
      .filter((v) => isDict(v) && v.Resources !== undefined && isDict(v.Resources) && v.Resources.Font !== undefined)
      .flatMap((v) => Object.values(((v as { Resources: { Font: Record<string, Ref> } }).Resources.Font)));
    expect(fonts).toHaveLength(1);
    const font = pdf.objects.get(fonts[0]!.id)!.value;
    expect(isDict(font) && font.Type instanceof Name && font.Type.value).toBe('Font');
  });
});

describe('PdfObjects.rollback', () => {
  it('keeps every earlier stream however many wait, and drops the later ones wherever they were pushed', async () => {
    const objects = new PdfObjects();
    const empty = new Uint8Array(0);
    const refs = Array.from({ length: 300_000 }, () => objects.alloc());
    const mark = objects.mark();
    objects.streamDeflated(objects.alloc(), {}, empty);
    for (const ref of refs) objects.streamDeflated(ref, {}, empty);
    objects.rollback(mark);
    await objects.settle(false, async (d) => d);
    // Serializing throws for an allocated object never written, and holds no other.
    expect(new TextDecoder().decode(objects.serialize(refs[0]!).slice(-60))).toContain('%%EOF');
    expect(objects.mark()).toBe(refs.length);
  }, 30_000); // So many streams take over 5 s on a GitHub runner.
});
