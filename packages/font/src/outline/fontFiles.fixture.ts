/**
 * Font files built for tests: a collection over a real font, a resource fork, and the smallest sfnt.
 */

import { tablesOf } from '../pbt.fixture';

/**
 * Build a two-member collection out of one real font, by writing a `ttcf`
 * header in front of two copies of its table directory that both point at the
 * same table bytes. That is exactly the structure a real `.ttc` has — N
 * directories over one shared pool — so unpacking either member has to
 * reproduce the original font.
 */
export function synthesizeCollection(single: ArrayBuffer): ArrayBuffer {
  const src = new DataView(single);
  const numTables = src.getUint16(4);
  const dirBytes = 12 + numTables * 16;
  const header = 12 + 2 * 4;               // ttcf header + two member offsets
  const total = header + dirBytes * 2 + single.byteLength;

  const out = new ArrayBuffer(total);
  const dst = new DataView(out);
  const dstBytes = new Uint8Array(out);

  for (const [i, ch] of [...'ttcf'].entries()) dst.setUint8(i, ch.charCodeAt(0));
  dst.setUint16(4, 1); dst.setUint16(6, 0);
  dst.setUint32(8, 2);
  dst.setUint32(12, header);
  dst.setUint32(16, header + dirBytes);

  // The shared table pool: the whole original font, tables reachable at their
  // original offsets plus this shift.
  const poolAt = header + dirBytes * 2;
  dstBytes.set(new Uint8Array(single), poolAt);

  for (const member of [header, header + dirBytes]) {
    dstBytes.set(new Uint8Array(single, 0, dirBytes), member);
    for (let i = 0; i < numTables; i++) {
      const at = member + 12 + i * 16;
      dst.setUint32(at + 8, src.getUint32(12 + i * 16 + 8) + poolAt);
    }
  }
  return out;
}

/** The sum of `data`'s big-endian 32-bit words, its last one padded with zeros: an sfnt checksum. */
function wordSum(data: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum = (sum + data[i]! * 2 ** (24 - 8 * (i % 4))) >>> 0;
  return sum;
}

/**
 * Every checksum `font` records wrongly: a table's by its tag, and the whole file's as `file`. A `head` table is
 * summed with its `checkSumAdjustment` as zero, and that field makes the file sum to 0xB1B0AFBA.
 */
export function wrongChecksums(font: ArrayBuffer): string[] {
  const view = new DataView(font);
  const wrong = tablesOf(font).filter(({ tag, offset, length }, i) => {
    const data = new Uint8Array(font, offset, length).slice();
    if (tag === 'head') data.fill(0, 8, 12);
    return wordSum(data) !== view.getUint32(12 + i * 16 + 4);
  }).map((t) => t.tag);
  if (wordSum(new Uint8Array(font)) !== 0xb1b0afba) wrong.push('file');
  return wrong;
}

/** `font`'s table bytes by tag, `head`'s `checkSumAdjustment` zeroed: it sums the whole file, so it moves with the layout. */
export function tablesUnadjusted(font: ArrayBuffer): Map<string, Uint8Array> {
  return new Map(tablesOf(font).map(({ tag, offset, length }) => {
    const data = new Uint8Array(font, offset, length).slice();
    if (tag === 'head') data.fill(0, 8, 12);
    return [tag, data];
  }));
}

/** The smallest sfnt that can be told apart: one `name` table holding a
 *  Macintosh-encoded PostScript name. */
export function tinyFont(postScriptName: string): Uint8Array {
  const nameTable = 6 + 12 + postScriptName.length;
  const out = new Uint8Array(12 + 16 + nameTable);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, 1);
  [...'name'].forEach((ch, i) => view.setUint8(12 + i, ch.charCodeAt(0)));
  view.setUint32(12 + 8, 28);
  view.setUint32(12 + 12, nameTable);
  view.setUint16(28 + 2, 1);            // one record
  view.setUint16(28 + 4, 18);           // strings follow it
  view.setUint16(28 + 6, 1);            // platform: Macintosh
  view.setUint16(28 + 6 + 6, 6);        // nameID 6
  view.setUint16(28 + 6 + 8, postScriptName.length);
  [...postScriptName].forEach((ch, i) => view.setUint8(28 + 18 + i, ch.charCodeAt(0)));
  view.setUint32(12 + 4, wordSum(out.subarray(28)));
  return out;
}

/** A `ttcf` collection of `fonts`, each whole font's table directory rewritten to its new offset. Each font starts on a
 *  four-byte boundary, as a collection's tables have to. */
export function collectionOf(fonts: readonly Uint8Array[]): ArrayBuffer {
  const header = 12 + fonts.length * 4;
  const padded = (f: Uint8Array): number => (f.length + 3) & ~3;
  const out = new Uint8Array(header + fonts.reduce((n, f) => n + padded(f), 0));
  const view = new DataView(out.buffer);
  [...'ttcf'].forEach((ch, i) => view.setUint8(i, ch.charCodeAt(0)));
  view.setUint16(4, 1);
  view.setUint32(8, fonts.length);
  let at = header;
  fonts.forEach((font, i) => {
    view.setUint32(12 + i * 4, at);
    out.set(font, at);
    const tables = view.getUint16(at + 4);
    for (let t = 0; t < tables; t++) {
      const offset = at + 12 + t * 16 + 8;
      view.setUint32(offset, view.getUint32(offset) + at);
    }
    at += padded(font);
  });
  return out.buffer;
}

/** A resource fork holding `resources`, each under its four-letter type. */
export function dataFork(resources: ReadonlyArray<{ type: string; data: Uint8Array }>): ArrayBuffer {
  const dataOffset = 256;
  const dataLength = resources.reduce((n, r) => n + 4 + r.data.length, 0);
  const types = [...new Set(resources.map((r) => r.type))];
  const typeList = 2 + types.length * 8;
  const mapLength = 28 + typeList + resources.length * 12;
  const mapOffset = dataOffset + dataLength;
  const out = new ArrayBuffer(mapOffset + mapLength);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);
  view.setUint32(0, dataOffset);
  view.setUint32(4, mapOffset);
  view.setUint32(8, dataLength);
  view.setUint32(12, mapLength);

  const byType = new Map<string, number[]>();
  let cursor = 0;
  for (const r of resources) {
    const offsets = byType.get(r.type) ?? [];
    offsets.push(cursor);
    byType.set(r.type, offsets);
    view.setUint32(dataOffset + cursor, r.data.length);
    bytes.set(r.data, dataOffset + cursor + 4);
    cursor += 4 + r.data.length;
  }

  const typeListAt = mapOffset + 28;
  view.setUint16(mapOffset + 24, 28);
  view.setUint16(mapOffset + 26, mapLength);
  view.setUint16(typeListAt, types.length - 1);
  let refAt = typeList;
  types.forEach((type, t) => {
    const offsets = byType.get(type)!;
    const entry = typeListAt + 2 + t * 8;
    [...type].forEach((ch, i) => view.setUint8(entry + i, ch.charCodeAt(0)));
    view.setUint16(entry + 4, offsets.length - 1);
    view.setUint16(entry + 6, refAt);
    offsets.forEach((off, i) => {
      const ref = typeListAt + refAt + i * 12;
      view.setUint16(ref, 128 + i);
      view.setUint16(ref + 2, 0xffff);
      view.setUint8(ref + 5, (off >> 16) & 0xff);
      view.setUint8(ref + 6, (off >> 8) & 0xff);
      view.setUint8(ref + 7, off & 0xff);
    });
    refAt += offsets.length * 12;
  });
  return out;
}

/** A version 0 `kern` table of one format 0 subtable holding `pairs`. */
export function kernTable(pairs: readonly [number, number, number][]): Uint8Array {
  const out = new Uint8Array(4 + 14 + pairs.length * 6);
  const v = new DataView(out.buffer);
  v.setUint16(2, 1);
  v.setUint16(4 + 2, 14 + pairs.length * 6);
  v.setUint16(4 + 4, 0x0001);
  v.setUint16(4 + 6, pairs.length);
  if (pairs.length > 0) {
    const entrySelector = Math.floor(Math.log2(pairs.length));
    const searchRange = 6 * 2 ** entrySelector;
    v.setUint16(12, searchRange);
    v.setUint16(14, entrySelector);
    v.setUint16(16, pairs.length * 6 - searchRange);
  }
  const sorted = [...pairs].sort(([l, r], [otherL, otherR]) => l - otherL || r - otherR);
  sorted.forEach(([l, r, value], i) => {
    v.setUint16(18 + i * 6, l);
    v.setUint16(18 + i * 6 + 2, r);
    v.setInt16(18 + i * 6 + 4, value);
  });
  return out;
}
