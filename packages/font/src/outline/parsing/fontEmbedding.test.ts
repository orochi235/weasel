import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fontEmbedding } from './fontEmbedding';
import type { FaceEmbedding } from './OutlineFace';
import { _resetFontOutlinesForTests, loadFontOutlines, registerFontOutlines } from '../registering/outlineRegistry';
import { createOpenTypeParser, openTypeParser } from './opentypeParser';
import { sfntFromCollection } from '../container/sfnt';

const INTER_TTF = resolve(import.meta.dirname, '../../../../../assets/fonts/inter/inter.ttf');

function interBytes(): ArrayBuffer {
  const buf = readFileSync(INTER_TTF);
  // Built in this test's realm: the registry's `instanceof ArrayBuffer` rejects Node's.
  const out = new ArrayBuffer(buf.byteLength);
  new Uint8Array(out).set(buf);
  return out;
}

/** A one-member `ttcf` wrapper: header, one table directory, then the whole font as the table pool. */
function oneMemberCollection(single: ArrayBuffer): ArrayBuffer {
  const src = new DataView(single);
  const numTables = src.getUint16(4);
  const dirBytes = 12 + numTables * 16;
  const header = 16;
  const out = new ArrayBuffer(header + dirBytes + single.byteLength);
  const dst = new DataView(out);
  const bytes = new Uint8Array(out);
  [...'ttcf'].forEach((ch, i) => dst.setUint8(i, ch.charCodeAt(0)));
  dst.setUint16(4, 1);
  dst.setUint32(8, 1);
  dst.setUint32(12, header);
  const poolAt = header + dirBytes;
  bytes.set(new Uint8Array(single), poolAt);
  bytes.set(new Uint8Array(single, 0, dirBytes), header);
  for (let i = 0; i < numTables; i++) {
    const at = header + 12 + i * 16 + 8;
    dst.setUint32(at, src.getUint32(12 + i * 16 + 8) + poolAt);
  }
  return out;
}

/** The font as an uncompressed WOFF 1.0: each table stored whole, so `compLength` equals `origLength`. */
function uncompressedWoff(single: ArrayBuffer): ArrayBuffer {
  const src = new DataView(single);
  const numTables = src.getUint16(4);
  const dirAt = 44;
  let at = dirAt + numTables * 20;
  const tables = Array.from({ length: numTables }, (_, i) => {
    const rec = 12 + i * 16;
    const t = { rec, offset: src.getUint32(rec + 8), length: src.getUint32(rec + 12), woffAt: at };
    at += (t.length + 3) & ~3;
    return t;
  });
  const out = new ArrayBuffer(at);
  const dst = new DataView(out);
  const bytes = new Uint8Array(out);
  [...'wOFF'].forEach((ch, i) => dst.setUint8(i, ch.charCodeAt(0)));
  dst.setUint32(4, src.getUint32(0));
  dst.setUint32(8, at);
  dst.setUint16(12, numTables);
  dst.setUint32(16, single.byteLength);
  dst.setUint16(20, 1);
  tables.forEach((t, i) => {
    const d = dirAt + i * 20;
    dst.setUint32(d, src.getUint32(t.rec));
    dst.setUint32(d + 4, t.woffAt);
    dst.setUint32(d + 8, t.length);
    dst.setUint32(d + 12, t.length);
    dst.setUint32(d + 16, src.getUint32(t.rec + 4));
    bytes.set(new Uint8Array(single, t.offset, t.length), t.woffAt);
  });
  return out;
}

function tableOffset(bytes: ArrayBuffer, tag: string): number {
  const view = new DataView(bytes);
  for (let i = 0; i < view.getUint16(4); i++) {
    const at = 12 + i * 16;
    const t = String.fromCharCode(...[0, 1, 2, 3].map((k) => view.getUint8(at + k)));
    if (t === tag) return view.getUint32(at + 8);
  }
  throw new Error(`no ${tag} table`);
}

afterEach(() => _resetFontOutlinesForTests());

describe('fontEmbedding', () => {
  it('measures the capital H when OS/2 has no cap height', async () => {
    const bytes = interBytes();
    new DataView(bytes).setUint16(tableOffset(bytes, 'OS/2'), 1);
    const face = await createOpenTypeParser()(bytes);
    expect(face.faceMetrics?.capHeight).toBeUndefined();
    expect(face.embedding!().capHeight).toBe(1490);
  });

  it('answers the registered TrueType face with its glyph map', async () => {
    registerFontOutlines('emb-inter', {}, interBytes());
    const e = (await fontEmbedding('emb-inter', 400, 'normal'))!;
    expect(e.outlines).toBe('truetype');
    expect(e.embeddable).toBe(true);
    expect(e.unitsPerEm).toBeGreaterThan(0);
    expect(e.postScriptName.length).toBeGreaterThan(0);
    expect(e.glyphIndexOf(0x41)).toBeGreaterThan(0);
    expect(e.glyphIndexOf(0x1f600)).toBeNull();
    expect(e.advanceOfGlyph(e.glyphIndexOf(0x41)!)).toBeGreaterThan(0);
    expect(new Uint8Array(e.sfnt, 0, 4)).toEqual(new Uint8Array([0, 1, 0, 0]));
  });

  it('answers null for a family with nothing registered', async () => {
    expect(await fontEmbedding('nobody', 400, 'normal')).toBeNull();
  });

  /** Registers 'emb-swap' with a face whose embedding is `embedding`, once `ready` resolves. */
  const registerSwap = (embedding: FaceEmbedding, ready?: Promise<void>) => registerFontOutlines('emb-swap', {}, new ArrayBuffer(4), {
    parser: async () => {
      await ready;
      return { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0, kernOf: () => 0, glyphD: () => null, embedding: () => embedding };
    },
  });

  it('answers from the registration whose load settled when it is replaced before the caller resumes', async () => {
    const [first, second] = [{} as FaceEmbedding, {} as FaceEmbedding];
    registerSwap(first);
    await loadFontOutlines('emb-swap');
    const pending = fontEmbedding('emb-swap', 400, 'normal');
    registerSwap(second);
    expect(await pending).toBe(first);
    expect(await fontEmbedding('emb-swap', 400, 'normal')).toBe(second);
  });

  it('answers from the replacement when a registration is replaced while it loads', async () => {
    const [first, second] = [{} as FaceEmbedding, {} as FaceEmbedding];
    registerSwap(first, new Promise(() => {}));
    const pending = fontEmbedding('emb-swap', 400, 'normal');
    registerSwap(second);
    expect(await pending).toBe(second);
  });

  it('answers null for a face whose parser cannot embed', async () => {
    registerFontOutlines('emb-bare', {}, interBytes(), {
      parser: async (bytes) => {
        const { embedding: _drop, ...rest } = await openTypeParser(bytes);
        return rest;
      },
    });
    expect(await fontEmbedding('emb-bare', 400, 'normal')).toBeNull();
  });

  it('reports a restricted face as not embeddable', async () => {
    const bytes = interBytes();
    new DataView(bytes).setUint16(tableOffset(bytes, 'OS/2') + 8, 0x0002);
    registerFontOutlines('emb-locked', {}, bytes);
    expect((await fontEmbedding('emb-locked', 400, 'normal'))!.embeddable).toBe(false);
  });

  it('reads an OS/2 version 0–2 face setting Restricted beside a looser permission as the looser one', async () => {
    const bytes = interBytes();
    const os2 = tableOffset(bytes, 'OS/2');
    new DataView(bytes).setUint16(os2, 2);
    new DataView(bytes).setUint16(os2 + 8, 0x0006);
    registerFontOutlines('emb-preview', {}, bytes);
    expect((await fontEmbedding('emb-preview', 400, 'normal'))!.embeddable).toBe(true);
  });

  it('reads an OS/2 version 3+ face setting Restricted beside another permission as Restricted', async () => {
    const bytes = interBytes();
    const os2 = tableOffset(bytes, 'OS/2');
    expect(new DataView(bytes).getUint16(os2)).toBeGreaterThanOrEqual(3);
    new DataView(bytes).setUint16(os2 + 8, 0x0006);
    registerFontOutlines('emb-mixed', {}, bytes);
    expect((await fontEmbedding('emb-mixed', 400, 'normal'))!.embeddable).toBe(false);
  });

  it('cuts a collection member out of its collection', async () => {
    const collection = oneMemberCollection(interBytes());
    expect(String.fromCharCode(...new Uint8Array(collection, 0, 4))).toBe('ttcf');
    const name = sfntFromCollection(collection).names[0]!;
    registerFontOutlines('emb-ttc', {}, collection, { parser: createOpenTypeParser(name) });
    const e = (await fontEmbedding('emb-ttc', 400, 'normal'))!;
    expect(new Uint8Array(e.sfnt, 0, 4)).toEqual(new Uint8Array([0, 1, 0, 0]));
    expect(e.postScriptName).toBe(name);
  });

  it('embeds a WOFF face as the sfnt it wraps', async () => {
    const woff = uncompressedWoff(interBytes());
    expect(String.fromCharCode(...new Uint8Array(woff, 0, 4))).toBe('wOFF');
    registerFontOutlines('emb-woff', {}, woff);
    expect(await loadFontOutlines('emb-woff', {})).toBe('ready');
    expect(new DataView((await fontEmbedding('emb-woff', 400, 'normal'))!.sfnt).getUint32(0)).toBe(0x00010000);
  });

  it('reports a face that forbids subsetting as embeddable only whole', async () => {
    const bytes = interBytes();
    new DataView(bytes).setUint16(tableOffset(bytes, 'OS/2') + 8, 0x0100);
    registerFontOutlines('emb-whole', {}, bytes);
    expect(await fontEmbedding('emb-whole', 400, 'normal')).toMatchObject({ embeddable: true, subsettable: false });
    registerFontOutlines('emb-subset', {}, interBytes());
    expect(await fontEmbedding('emb-subset', 400, 'normal')).toMatchObject({ subsettable: true });
  });

  it('reports a bitmap-only face as not embeddable', async () => {
    const bytes = interBytes();
    new DataView(bytes).setUint16(tableOffset(bytes, 'OS/2') + 8, 0x0200);
    registerFontOutlines('emb-bitmap', {}, bytes);
    expect((await fontEmbedding('emb-bitmap', 400, 'normal'))!.embeddable).toBe(false);
  });
});
