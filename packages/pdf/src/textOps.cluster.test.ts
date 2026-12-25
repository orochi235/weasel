import { registerFontOutlines, unregisterFontOutlines } from '@weasel-js/font';
import type { PlacedGlyph } from '@weasel-js/text';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DocumentFonts } from './fonts/embedFont';
import { registryFontSource } from './fonts/fontSource';
import { latin1 } from './latin1';
import { name, PdfObjects } from './objects';
import { segmentGlyph } from './textOps';

const FAMILY = 'pdf-cluster-inter';
const buf = readFileSync(resolve(import.meta.dirname, '../../../assets/fonts/inter/inter.ttf'));
const inter = new ArrayBuffer(buf.byteLength);
new Uint8Array(inter).set(buf);
registerFontOutlines(FAMILY, {}, inter);
afterAll(() => unregisterFontOutlines(FAMILY, {}));

/** A code point shaped into `gids`, as a cluster reading back as `text`. */
const cluster = (text: string, gids: number[]) => ({
  cp: text.codePointAt(0)!,
  shaped: { d: null, key: '', rtl: false, glyphs: gids.map((gid) => ({ gid, x: 0, y: 0, advance: 0.5 })), text },
}) as unknown as PlacedGlyph;

async function written(objects: PdfObjects, fonts: DocumentFonts): Promise<string> {
  await fonts.finish();
  const root = objects.alloc();
  objects.set(root, { Type: name('Catalog') });
  await objects.settle(false, async (d) => d);
  return latin1(objects.serialize(root));
}

describe('segmentGlyph', () => {
  it('takes back a cluster\'s glyphs when one of them is missing, leaving no font in the file', async () => {
    const objects = new PdfObjects();
    const fonts = new DocumentFonts(objects, registryFontSource);
    const font = (await fonts.face(FAMILY, 400, 'normal'))!;
    const a = (await registryFontSource.embedding(FAMILY, 400, 'normal'))!.glyphIndexOf(0x61)!;
    expect(segmentGlyph(font, cluster('a\u0301', [a, 0]))).toBeNull();
    expect(() => font.ref).toThrow();
    const s = await written(objects, fonts);
    expect(s).not.toContain('/FontFile2');
  });

  it('leaves no abandoned reading in a face drawn elsewhere', async () => {
    const objects = new PdfObjects();
    const fonts = new DocumentFonts(objects, registryFontSource);
    const font = (await fonts.face(FAMILY, 400, 'normal'))!;
    const a = font.use(0x61)!;
    const b = font.use(0x62)!;
    const before = font.mark();
    expect(segmentGlyph(font, cluster('bx', [b, 0]))).toBeNull();
    expect(font.mark()).toEqual(before);
    expect(font.readsAs(a)).toBe('a');
    expect(font.readsAs(b)).toBe('b');
    expect(await written(objects, fonts)).toContain('/FontFile2');
  });
});
