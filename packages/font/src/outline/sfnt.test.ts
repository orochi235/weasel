import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkTableRecords, isDataForkFont, isFontCollection, sfntFromCollection } from './sfnt';
import { createOpenTypeParser } from './opentypeParser';
import { synthesizeCollection } from './fontFiles.fixture';
import { writeFont } from './writtenFont.fixture';

// packages/font/src/outline -> repo root
const INTER_TTF = resolve(import.meta.dirname, '../../../../assets/fonts/inter/inter.ttf');

function interBytes(): ArrayBuffer {
  const buf = readFileSync(INTER_TTF);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

function tag(view: DataView, at: number): string {
  return String.fromCharCode(
    view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
}

function tableMap(bytes: ArrayBuffer): Map<string, Uint8Array> {
  const view = new DataView(bytes);
  const n = view.getUint16(4);
  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const at = 12 + i * 16;
    const offset = view.getUint32(at + 8);
    const length = view.getUint32(at + 12);
    out.set(tag(view, at), new Uint8Array(bytes, offset, length));
  }
  return out;
}

/** A minimal Macintosh resource fork: the 16-byte header's four offsets,
 *  with a data segment and a map segment that tile the file exactly. That
 *  consistency is the whole signal — a `.dfont` opens with no magic. */
function synthesizeDataFork(dataLength = 64, mapLength = 32): ArrayBuffer {
  const dataOffset = 256;
  const total = dataOffset + dataLength + mapLength;
  const out = new ArrayBuffer(total);
  const view = new DataView(out);
  view.setUint32(0, dataOffset);
  view.setUint32(4, dataOffset + dataLength);   // map follows the data
  view.setUint32(8, dataLength);
  view.setUint32(12, mapLength);
  return out;
}

describe('dfont detection', () => {
  it('recognizes a resource-fork header', () => {
    expect(isDataForkFont(synthesizeDataFork())).toBe(true);
  });

  it('declines an empty one by name rather than reaching the parser', () => {
    expect(() => sfntFromCollection(synthesizeDataFork()))
      .toThrow(/\.dfont/);
  });

  it('does not claim bytes too short to hold the header', () => {
    expect(isDataForkFont(new ArrayBuffer(8))).toBe(false);
  });

  it('a signature wins over the offset heuristic', () => {
    // Byte-consistent by construction, but it says `ttcf` — the signature
    // check has to run first or a real collection could be misread.
    const fork = synthesizeDataFork();
    const view = new DataView(fork);
    for (const [i, ch] of [...'ttcf'].entries()) view.setUint8(i, ch.charCodeAt(0));
    expect(isDataForkFont(fork)).toBe(false);
  });
});

describe.skipIf(!existsSync(INTER_TTF))('sfnt collection unpacking', () => {
  it('a real font is not mistaken for a resource fork', () => {
    expect(isDataForkFont(interBytes())).toBe(false);
  });

  it('passes a single font through untouched', () => {
    const bytes = interBytes();
    expect(isFontCollection(bytes)).toBe(false);
    const { bytes: out, matched } = sfntFromCollection(bytes);
    expect(out).toBe(bytes);
    expect(matched).toBe(true);
  });

  it('unpacks a collection member back to an equivalent standalone font', () => {
    const single = interBytes();
    const collection = synthesizeCollection(single);
    expect(isFontCollection(collection)).toBe(true);

    const out = sfntFromCollection(collection).bytes!;
    expect(isFontCollection(out)).toBe(false);

    // Table *bytes* must survive exactly — they are copied, never re-encoded,
    // which is what lets the directory's original checksums stay valid.
    const before = tableMap(single);
    const after = tableMap(out);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [name, data] of before) {
      expect(Array.from(after.get(name)!)).toEqual(Array.from(data));
    }
  });

  it('refuses a collection cut off before the end of a table', () => {
    const collection = synthesizeCollection(interBytes());
    const truncated = collection.slice(0, collection.byteLength - 1024);
    expect(() => sfntFromCollection(truncated)).toThrow(/truncated/);
  });

  it('selects the member whose PostScript name matches', () => {
    const collection = synthesizeCollection(interBytes());
    expect(sfntFromCollection(collection, 'Inter-Regular').matched).toBe(true);
    expect(sfntFromCollection(collection, 'NoSuchFace-Bold').matched).toBe(false);
    expect(sfntFromCollection(collection, 'NoSuchFace-Bold').bytes).toBeNull();
  });

  it('still unpacks a member when another member\'s name table lies past the end of the file', () => {
    const collection = synthesizeCollection(interBytes());
    const view = new DataView(collection);
    const second = view.getUint32(16);
    for (let i = 0; i < view.getUint16(second + 4); i++) {
      const at = second + 12 + i * 16;
      if (tag(view, at) === 'name') view.setUint32(at + 8, collection.byteLength + 64);
    }
    const { matched, names, bytes } = sfntFromCollection(collection, 'Inter-Regular');
    expect(matched).toBe(true);
    expect(names).toEqual(['Inter-Regular', null]);
    expect(bytes!.byteLength).toBeGreaterThan(0);
  });

  it('names every member, so a caller can say what it was offered', () => {
    const collection = synthesizeCollection(interBytes());
    expect(sfntFromCollection(collection, 'NoSuchFace-Bold').names).toEqual(['Inter-Regular', 'Inter-Regular']);
  });

  it('the parser rejects a member it was asked for by a name the collection does not hold', async () => {
    const collection = synthesizeCollection(interBytes());
    await expect(createOpenTypeParser('NoSuchFace-Bold')(collection))
      .rejects.toThrow(/"NoSuchFace-Bold".*Inter-Regular/);
    await expect(createOpenTypeParser('Inter-Regular')(collection)).resolves.toBeTruthy();
    await expect(createOpenTypeParser()(collection)).resolves.toBeTruthy();
  });
});

describe('a collection member whose directory names a table twice', () => {
  const ttc = (): ArrayBuffer => synthesizeCollection(writeFont({
    family: 'Probe', unitsPerEm: 1000, glyphs: [{ unicodes: [65], advance: 500, contours: [] }],
  }));
  /** The first member's directory starts after the 12-byte header and two member offsets. */
  const record = (i: number): number => 20 + 12 + i * 16;

  it('refuses two records over the same bytes, rather than copying them once each', () => {
    const bytes = ttc();
    const view = new DataView(bytes);
    view.setUint32(record(1) + 8, view.getUint32(record(0) + 8));
    view.setUint32(record(1) + 12, view.getUint32(record(0) + 12));
    expect(() => sfntFromCollection(bytes)).toThrow(/font collection is damaged: tables .* overlap/);
  });

  it('refuses one tag listed twice', () => {
    const bytes = ttc();
    const view = new DataView(bytes);
    view.setUint32(record(1), view.getUint32(record(0)));
    expect(() => sfntFromCollection(bytes)).toThrow(/font collection is damaged: table ".{4}" is listed twice/);
  });
});

describe('a single font whose directory the checks and opentype.js would read differently', () => {
  const font = (): ArrayBuffer => writeFont({
    family: 'Probe', unitsPerEm: 1000, glyphs: [{ unicodes: [65], advance: 500, contours: [] }],
  });
  const record = (bytes: ArrayBuffer, wanted: string): number => {
    const view = new DataView(bytes);
    for (let i = 0; i < view.getUint16(4); i++) if (tag(view, 12 + i * 16) === wanted) return 12 + i * 16;
    throw new Error(`no ${wanted} record`);
  };

  const CHECKED = ['cmap', 'CFF ', 'glyf', 'loca'];

  it('passes a well-formed font', () => {
    expect(() => checkTableRecords(font(), CHECKED)).not.toThrow();
    expect(() => checkTableRecords(interBytes(), CHECKED)).not.toThrow();
  });

  it('passes a table it was not asked about, listed twice or past the end of the file', () => {
    const bytes = font();
    const view = new DataView(bytes);
    const at = record(bytes, 'post');
    view.setUint32(at + 12, bytes.byteLength);
    expect(() => checkTableRecords(bytes, CHECKED)).not.toThrow();
  });

  it('refuses a tag listed twice', async () => {
    const bytes = font();
    const view = new DataView(bytes);
    const cmap = record(bytes, 'cmap');
    const other = cmap === 12 ? 28 : 12;
    view.setUint32(other, view.getUint32(cmap));
    expect(() => checkTableRecords(bytes, CHECKED)).toThrow(/table "cmap" is listed twice/);
    await expect(createOpenTypeParser()(bytes)).rejects.toThrow(/listed twice/);
  });

  it('refuses a table whose stated length runs past the end of the file', async () => {
    const bytes = font();
    const view = new DataView(bytes);
    view.setUint32(record(bytes, 'cmap') + 12, bytes.byteLength);
    expect(() => checkTableRecords(bytes, CHECKED)).toThrow(/table "cmap" runs past the end of the file/);
    await expect(createOpenTypeParser()(bytes)).rejects.toThrow(/runs past the end/);
  });

  it('refuses a directory cut off by the end of the file', () => {
    expect(() => checkTableRecords(font().slice(0, 20), CHECKED)).toThrow(/table directory runs past the end/);
  });
});
