/** A single font's tables read out and written back as a file of their own. */

import { tableOf, tableTags } from './sfnt';

const pad4 = (n: number): number => (n + 3) & ~3;

const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The sum of the 32-bit words of `b`, whose length is a multiple of four. */
function checksum(b: Uint8Array): number {
  const v = viewOf(b);
  let sum = 0;
  for (let i = 0; i < b.byteLength; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
  return sum;
}

/**
 * The tables of `sfnt` by tag, copied out, those of `first` before the rest. One past the file's end is left out, and so
 * is one that would take the copies past twice the file: tables laid over each other are damage.
 */
export function copyTables(sfnt: ArrayBuffer, first: readonly string[]): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  let left = sfnt.byteLength * 2;
  for (const tag of [...first, ...tableTags(sfnt)]) {
    const table = tableOf(sfnt, tag);
    if (out.has(tag) || !table || table.byteLength > left) continue;
    left -= table.byteLength;
    out.set(tag, new Uint8Array(sfnt.slice(table.byteOffset, table.byteOffset + table.byteLength)));
  }
  return out;
}

/** `tables` written as a standalone font, in tag order, its checksums and `head.checkSumAdjustment` filled in. */
export function writeSfnt(tables: ReadonlyMap<string, Uint8Array>, flavor = 0x00010000): ArrayBuffer {
  const tags = [...tables.keys()].sort();
  const directory = 12 + tags.length * 16;
  const out = new Uint8Array(tags.reduce((n, tag) => n + pad4(tables.get(tag)!.byteLength), directory));
  const v = viewOf(out);
  v.setUint32(0, flavor);
  v.setUint16(4, tags.length);
  const entrySelector = tags.length ? Math.floor(Math.log2(tags.length)) : 0;
  const searchRange = tags.length ? 2 ** entrySelector * 16 : 0;
  v.setUint16(6, searchRange);
  v.setUint16(8, entrySelector);
  v.setUint16(10, tags.length * 16 - searchRange);
  let cursor = directory;
  let head: number | null = null;
  tags.forEach((tag, i) => {
    const data = tables.get(tag)!;
    const record = 12 + i * 16;
    for (let c = 0; c < 4; c++) out[record + c] = tag.charCodeAt(c);
    out.set(data, cursor);
    if (tag === 'head' && data.byteLength >= 12) {
      head = cursor;
      v.setUint32(head + 8, 0);
    }
    v.setUint32(record + 4, checksum(out.subarray(cursor, cursor + pad4(data.byteLength))));
    v.setUint32(record + 8, cursor);
    v.setUint32(record + 12, data.byteLength);
    cursor += pad4(data.byteLength);
  });
  if (head !== null) v.setUint32(head + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out.buffer;
}
