import { describe, expect, it, vi } from 'vitest';
import { deflateSync } from 'node:zlib';
import { ReadableStream } from 'node:stream/web';
import { interBytes, tablesOf } from '../../pbt.fixture';
import { tablesUnadjusted, wrongChecksums } from '../fontFiles.fixture';
import { createOpenTypeParser } from '../parsing/opentypeParser';
import { sfntFromWoff } from './woff';
import { writeFont } from '../writtenFont.fixture';

/** `sfnt` packed as WOFF 1, each table compressed when that makes it smaller. */
function woffOf(sfnt: ArrayBuffer): ArrayBuffer {
  const view = new DataView(sfnt);
  const tables = tablesOf(sfnt).map((t, i) => {
    const raw = new Uint8Array(sfnt, t.offset, t.length);
    const packed = new Uint8Array(deflateSync(raw));
    return { tag: t.tag, checksum: view.getUint32(12 + i * 16 + 4), raw, data: packed.length < raw.length ? packed : raw };
  });
  let size = 44 + tables.length * 20;
  for (const t of tables) size += (t.data.length + 3) & ~3;
  const out = new DataView(new ArrayBuffer(size));
  out.setUint32(0, 0x774f4646);
  out.setUint32(4, view.getUint32(0));
  out.setUint32(8, size);
  out.setUint16(12, tables.length);
  let at = 44 + tables.length * 20;
  tables.forEach((t, i) => {
    const rec = 44 + i * 20;
    [...t.tag].forEach((c, j) => out.setUint8(rec + j, c.charCodeAt(0)));
    out.setUint32(rec + 4, at);
    out.setUint32(rec + 8, t.data.length);
    out.setUint32(rec + 12, t.raw.length);
    out.setUint32(rec + 16, t.checksum);
    new Uint8Array(out.buffer, at, t.data.length).set(t.data);
    at += (t.data.length + 3) & ~3;
  });
  return out.buffer;
}

/** A CFF font opentype.js wrote, with its Top DICT's CharStrings operand rewritten as five operands. */
function damagedCff(): ArrayBuffer {
  const bytes = writeFont({
    family: 'f', unitsPerEm: 1000,
    glyphs: [{ unicodes: [65], advance: 500, contours: [{ start: [0, 0], segments: [{ kind: 'L', to: [0, 700] }, { kind: 'L', to: [500, 0] }] }] }],
  });
  const t = tablesOf(bytes).find((r) => r.tag === 'CFF ')!;
  const view = new DataView(bytes, t.offset, t.length);
  for (let i = 5; i < view.byteLength; i++) {
    if (view.getUint8(i) === 17 && view.getUint8(i - 5) === 29) {
      new Uint8Array(bytes, t.offset + i - 5, 5).fill(139);
      return bytes;
    }
  }
  throw new Error('no CharStrings operator written as a 5-byte integer');
}

describe('WOFF faces', () => {
  it('rebuild the sfnt they wrap, table for table', async () => {
    const inter = interBytes();
    const sfnt = await sfntFromWoff(woffOf(inter));
    expect(tablesOf(sfnt).map((t) => t.tag)).toEqual(tablesOf(inter).map((t) => t.tag));
    const got = tablesUnadjusted(sfnt);
    for (const [tag, data] of tablesUnadjusted(inter)) expect(got.get(tag), tag).toEqual(data);
    expect(wrongChecksums(sfnt)).toEqual([]);
  });

  it('kern as their sfnt does, through a GPOS extension lookup', async () => {
    const parse = createOpenTypeParser();
    const ttf = await parse(interBytes());
    const woff = await parse(woffOf(interBytes()));
    const pairs: [number, number][] = [];
    for (const l of 'AVTWYLPFo') for (const r of 'AVTWYoaey.,') pairs.push([l.codePointAt(0)!, r.codePointAt(0)!]);
    const kerns = pairs.map(([l, r]) => ttf.kernOf(l, r));
    expect(kerns.some((k) => k !== 0)).toBe(true);
    expect(pairs.map(([l, r]) => woff.kernOf(l, r))).toEqual(kerns);
  });

  it('carry an embeddable sfnt', async () => {
    const woff = await createOpenTypeParser()(woffOf(interBytes()));
    const sfnt = woff.embedding?.().sfnt;
    expect(sfnt && new DataView(sfnt).getUint32(0)).toBe(0x00010000);
  });

  it('have their CFF table checked before opentype.js reads it', async () => {
    await expect(createOpenTypeParser()(woffOf(damagedCff()))).rejects.toThrow(/CFF table is damaged/);
  }, 5000);

  it('stop inflating a table once it passes its recorded length', async () => {
    const woff = new DataView(woffOf(interBytes()));
    // The first table, recorded as 100 bytes, holding a stream that inflates to 64 MB.
    const bomb = new Uint8Array(deflateSync(new Uint8Array(64 << 20)));
    const bytes = new Uint8Array(woff.byteLength + bomb.length);
    bytes.set(new Uint8Array(woff.buffer));
    bytes.set(bomb, woff.byteLength);
    const view = new DataView(bytes.buffer);
    view.setUint32(44 + 4, woff.byteLength);
    view.setUint32(44 + 8, bomb.length);
    view.setUint32(44 + 12, bomb.length + 100);
    const Real = globalThis.DecompressionStream;
    let inflated = 0;
    vi.stubGlobal('DecompressionStream', class {
      readonly writable: unknown;
      readonly readable: unknown;
      constructor(format: CompressionFormat) {
        const real = new Real(format);
        this.writable = real.writable;
        const reader = real.readable.getReader();
        this.readable = new ReadableStream<Uint8Array>({
          async pull(out) {
            const r = await reader.read();
            if (r.done) { out.close(); return; }
            inflated += r.value.byteLength;
            out.enqueue(r.value);
          },
          cancel: (reason) => reader.cancel(reason),
        });
      }
    });
    try {
      await expect(sfntFromWoff(bytes.buffer)).rejects.toThrow(/length other than its recorded one/);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(inflated).toBeLessThan(8 << 20);
  });

  it('refuse a table with a stored length greater than its original length', async () => {
    const bytes = woffOf(interBytes());
    const view = new DataView(bytes);
    view.setUint32(44 + 8, view.getUint32(44 + 12) + 1);
    await expect(sfntFromWoff(bytes)).rejects.toThrow(/stored length exceeds its original length/);
  });

  it('refuse a table listed twice', async () => {
    const view = new DataView(woffOf(interBytes()));
    view.setUint32(44 + 20, view.getUint32(44));
    await expect(sfntFromWoff(view.buffer as ArrayBuffer)).rejects.toThrow(/a table is listed twice/);
  });

  it('refuse tables sharing stored bytes', async () => {
    const view = new DataView(woffOf(interBytes()));
    for (const field of [4, 8, 12, 16]) view.setUint32(44 + 20 + field, view.getUint32(44 + field));
    await expect(sfntFromWoff(view.buffer as ArrayBuffer)).rejects.toThrow(/two of its tables overlap/);
  });

  it('refuse a table recording more than its compressed data could inflate to, before inflating it', async () => {
    const view = new DataView(woffOf(interBytes()));
    const at = [...Array(view.getUint16(12)).keys()].map((i) => 44 + i * 20)
      .find((rec) => view.getUint32(rec + 8) < view.getUint32(rec + 12))!;
    view.setUint32(at + 12, view.getUint32(at + 8) * 1033);
    const inflate = vi.fn();
    vi.stubGlobal('DecompressionStream', class { constructor() { inflate(); throw new Error('inflated'); } });
    try {
      await expect(sfntFromWoff(view.buffer as ArrayBuffer)).rejects.toThrow(/a length its compressed data cannot hold/);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(inflate).not.toHaveBeenCalled();
  });

  it('refuse a table that does not decompress', async () => {
    const woff = woffOf(interBytes());
    const view = new DataView(woff);
    const at = view.getUint32(44 + 4);
    new Uint8Array(woff, at, 8).fill(0xff);
    await expect(createOpenTypeParser()(woff)).rejects.toThrow(/WOFF file is damaged/);
  });
});

describe('a CFF font under a TrueType signature', () => {
  it('has its CFF table checked, as opentype.js reads it with no glyf and loca to read instead', async () => {
    const bytes = damagedCff();
    new DataView(bytes).setUint32(0, 0x00010000);
    await expect(createOpenTypeParser()(bytes)).rejects.toThrow(/CFF table is damaged/);
  }, 5000);
});
