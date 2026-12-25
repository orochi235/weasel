/**
 * A TrueType font program cut down to the glyphs one document draws.
 *
 * Glyph ids do not move: an unused glyph keeps its slot with an empty outline, so the face's own
 * ids stay valid (`/CIDToGIDMap` is `/Identity` unless a code differs from its glyph id, when
 * `embedFont` writes a mapping stream). The tables kept are the ones
 * ISO 32000 lists for an embedded TrueType program (9.9); `cmap`, `name`, `post` and the layout
 * tables are dropped, since a CID-keyed font is addressed by glyph id alone.
 */

import { type GlyphReader, readGlyphs } from '@weasel-js/font/sfnt';
import { maxOf } from '@weasel-js/geom';

const KEPT = ['cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep'];
const REQUIRED = ['glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp'];

type Tables = Map<string, Uint8Array>;

/** The tables the subset keeps; with `whole`, every table must lie inside the file, as the whole face is embedded. */
function readTables(sfnt: ArrayBuffer, whole = false): Tables {
  const unread = (what: string) => new Error(`pdf: a TrueType face's ${what} runs past its end`);
  if (sfnt.byteLength < 12) throw unread('header');
  const view = new DataView(sfnt);
  const count = view.getUint16(4);
  if (12 + count * 16 > sfnt.byteLength) throw unread('table directory');
  const out: Tables = new Map();
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 16;
    const tag = String.fromCharCode(...new Uint8Array(sfnt, at, 4));
    const [offset, length] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    const kept = KEPT.includes(tag);
    // A table the subset drops is never read, so it may lie anywhere.
    if ((kept || whole) && offset + length > sfnt.byteLength) throw unread(`"${tag}" table`);
    if (!kept) continue;
    // The glyph reader takes a tag's first record: two would let it check other bytes than the subset copies.
    if (out.has(tag)) throw new Error(`pdf: a TrueType face lists its "${tag}" table twice`);
    out.set(tag, new Uint8Array(sfnt, offset, length));
  }
  for (const tag of REQUIRED) if (!out.has(tag)) throw new Error(`pdf: a TrueType face has no "${tag}" table`);
  return out;
}

const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Each glyph's byte range in `glyf`. */
function glyphRanges(t: Tables, numGlyphs: number): [number, number][] {
  const loca = viewOf(t.get('loca')!);
  const long = viewOf(t.get('head')!).getInt16(50) === 1;
  const at = (i: number) => (long ? loca.getUint32(i * 4) : loca.getUint16(i * 2) * 2);
  return Array.from({ length: numGlyphs }, (_, i) => [at(i), at(i + 1)]);
}

/** The glyph ids a glyph's components name; empty for a simple or empty glyph. Throws on a glyph the
 *  font package's reader cannot read: one whose header, points, flags, components, or instructions run
 *  past its record, or whose contours are out of order. */
function componentsOf(reader: GlyphReader, gid: number): number[] {
  const glyph = reader.read(gid);
  if (!glyph) throw new Error(`pdf: a TrueType glyph runs past its end or is malformed (glyph ${gid})`);
  return glyph.kind === 'composite' ? glyph.components.map((c) => c.gid) : [];
}

/** `used`, `.notdef` and every component they reach, inside the face's glyph count. */
function closure(used: Iterable<number>, reader: GlyphReader, count: number): Set<number> {
  const keep = new Set<number>();
  const queue = [0, ...used];
  while (queue.length > 0) {
    const gid = queue.pop()!;
    if (keep.has(gid) || gid < 0 || gid >= count) continue;
    keep.add(gid);
    queue.push(...componentsOf(reader, gid));
  }
  return keep;
}

function checksum(b: Uint8Array): number {
  const v = viewOf(b);
  let sum = 0;
  for (let i = 0; i < b.byteLength; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
  return sum;
}

const pad4 = (n: number) => (n + 3) & ~3;

/** Writes the tables as an sfnt, with each checksum and `head.checkSumAdjustment` filled in. */
function writeSfnt(tables: Tables): Uint8Array {
  const tags = [...tables.keys()].sort();
  const dirBytes = 12 + tags.length * 16;
  let total = dirBytes;
  for (const tag of tags) total += pad4(tables.get(tag)!.byteLength);
  const out = new Uint8Array(total);
  const v = viewOf(out);
  v.setUint32(0, 0x00010000);
  v.setUint16(4, tags.length);
  const entrySelector = Math.floor(Math.log2(tags.length));
  const searchRange = 2 ** entrySelector * 16;
  v.setUint16(6, searchRange);
  v.setUint16(8, entrySelector);
  v.setUint16(10, tags.length * 16 - searchRange);
  let cursor = dirBytes;
  let headAt = 0;
  tags.forEach((tag, i) => {
    const data = tables.get(tag)!;
    const rec = 12 + i * 16;
    for (let c = 0; c < 4; c++) out[rec + c] = tag.charCodeAt(c);
    out.set(data, cursor);
    v.setUint32(rec + 4, checksum(out.subarray(cursor, cursor + pad4(data.byteLength))));
    v.setUint32(rec + 8, cursor);
    v.setUint32(rec + 12, data.byteLength);
    if (tag === 'head') headAt = cursor;
    cursor += pad4(data.byteLength);
  });
  v.setUint32(headAt + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out;
}

/** How many glyphs `sfnt` has. */
export function glyphCount(sfnt: ArrayBuffer): number {
  return viewOf(readTables(sfnt).get('maxp')!).getUint16(4);
}

/**
 * Throws, with a `pdf:` message, unless `sfnt` is a TrueType face `subsetTrueType` can read whole: every
 * table it keeps inside the file (with `whole`, every table, for a face embedded unsubset), the sizing fields in range, every glyph inside `glyf`, every metric inside
 * `hmtx`, every glyph's points, components, and instructions inside its record, and every component
 * one of the face's glyphs, none of them built from itself.
 */
export function checkTrueType(sfnt: ArrayBuffer, whole = false): void {
  const t = readTables(sfnt, whole);
  const bad = (what: string) => new Error(`pdf: a TrueType face's ${what}`);
  // A `glyf` face's `maxp` is version 1.0, whose 32 bytes carry the maxima a TrueType rasterizer sizes itself by.
  for (const [tag, min] of [['head', 54], ['hhea', 36], ['maxp', 32]] as const) {
    if (t.get(tag)!.byteLength < min) throw bad(`"${tag}" table is too short`);
  }
  const maxpVersion = viewOf(t.get('maxp')!).getUint32(0);
  if (maxpVersion !== 0x00010000) throw bad(`"maxp" table is version 0x${maxpVersion.toString(16).padStart(8, '0')}, not 1.0`);
  const numGlyphs = viewOf(t.get('maxp')!).getUint16(4);
  if (numGlyphs === 0) throw bad('glyph count is 0');
  const format = viewOf(t.get('head')!).getInt16(50);
  if (format !== 0 && format !== 1) throw bad(`"loca" format is ${format}`);
  if (t.get('loca')!.byteLength < (numGlyphs + 1) * (format ? 4 : 2)) throw bad('"loca" table is too short');
  const metrics = viewOf(t.get('hhea')!).getUint16(34);
  if (metrics === 0 || metrics > numGlyphs) throw bad(`metric count ${metrics} is outside 1..${numGlyphs}`);
  if (t.get('hmtx')!.byteLength < metrics * 4 + (numGlyphs - metrics) * 2) throw bad('"hmtx" table is too short');
  const glyf = t.get('glyf')!;
  // The reader clamps a record's end to its table, so the ranges are checked here first.
  for (const [start, end] of glyphRanges(t, numGlyphs)) {
    if (start > end || end > glyf.byteLength) throw bad('glyph runs outside its "glyf" table');
  }
  const reader = readerOf(sfnt);
  const parts: number[][] = [];
  for (let gid = 0; gid < numGlyphs; gid++) {
    parts.push(componentsOf(reader, gid));
    for (const part of parts[gid]!) {
      if (part >= numGlyphs) throw bad(`composite glyph names glyph ${part}, past its last glyph ${numGlyphs - 1}`);
    }
  }
  const cycle = cycleIn(parts);
  if (cycle !== null) throw bad(`composite glyph ${cycle} is built from itself`);
}

/** A glyph that reaches itself through the components `parts` lists for each glyph, or null when none does. */
function cycleIn(parts: readonly (readonly number[])[]): number | null {
  // 0 unvisited, 1 on the current path, 2 done.
  const state = new Uint8Array(parts.length);
  for (let root = 0; root < parts.length; root++) {
    if (state[root] !== 0) continue;
    const stack: [number, number][] = [[root, 0]];
    state[root] = 1;
    while (stack.length > 0) {
      const top = stack[stack.length - 1]!;
      const [gid, next] = top;
      if (next === parts[gid]!.length) {
        state[gid] = 2;
        stack.pop();
        continue;
      }
      top[1]++;
      const part = parts[gid]![next]!;
      if (state[part] === 1) return part;
      if (state[part] === 0) {
        state[part] = 1;
        stack.push([part, 0]);
      }
    }
  }
  return null;
}

/** The font package's reader of `sfnt`'s glyph records, which every check of a record goes through. */
function readerOf(sfnt: ArrayBuffer): GlyphReader {
  const reader = readGlyphs(sfnt);
  if (!reader) throw new Error('pdf: a TrueType face\'s glyph tables cannot be read');
  return reader;
}

/**
 * `sfnt`, a TrueType (`glyf`) face, holding only the outlines of `used`, `.notdef`, and the
 * components those glyphs are built from. Ids past the face's last glyph are ignored. Throws as
 * `checkTrueType` does on a face it cannot read.
 */
export function subsetTrueType(sfnt: ArrayBuffer, used: Iterable<number>): Uint8Array {
  checkTrueType(sfnt);
  const t = readTables(sfnt);
  const numGlyphs = viewOf(t.get('maxp')!).getUint16(4);
  const glyf = t.get('glyf')!;
  const ranges = glyphRanges(t, numGlyphs);
  const keep = closure(used, readerOf(sfnt), numGlyphs);
  const count = maxOf(keep) + 1;

  let glyfBytes = 0;
  for (const gid of keep) glyfBytes += pad4(ranges[gid]![1] - ranges[gid]![0]);
  const newGlyf = new Uint8Array(glyfBytes);
  const newLoca = new Uint8Array((count + 1) * 4);
  const loca = viewOf(newLoca);
  let cursor = 0;
  for (let gid = 0; gid < count; gid++) {
    loca.setUint32(gid * 4, cursor);
    if (!keep.has(gid)) continue;
    const [start, end] = ranges[gid]!;
    newGlyf.set(glyf.subarray(start, end), cursor);
    cursor += pad4(end - start);
  }
  loca.setUint32(count * 4, cursor);

  // Every glyph gets a full metric, so `numberOfHMetrics` is the glyph count.
  const hhea = t.get('hhea')!.slice();
  const hmtxIn = viewOf(t.get('hmtx')!);
  const longMetrics = viewOf(hhea).getUint16(34);
  const hmtx = new Uint8Array(count * 4);
  for (let gid = 0; gid < count; gid++) {
    const advance = hmtxIn.getUint16(Math.min(gid, longMetrics - 1) * 4);
    const lsb = gid < longMetrics ? hmtxIn.getInt16(gid * 4 + 2) : hmtxIn.getInt16(longMetrics * 4 + (gid - longMetrics) * 2);
    viewOf(hmtx).setUint16(gid * 4, advance);
    viewOf(hmtx).setInt16(gid * 4 + 2, lsb);
  }
  viewOf(hhea).setUint16(34, count);

  const head = t.get('head')!.slice();
  viewOf(head).setUint32(8, 0);
  viewOf(head).setInt16(50, 1);
  const maxp = t.get('maxp')!.slice();
  viewOf(maxp).setUint16(4, count);

  const out: Tables = new Map([
    ['glyf', newGlyf], ['head', head], ['hhea', hhea], ['hmtx', hmtx], ['loca', newLoca], ['maxp', maxp],
  ]);
  for (const tag of KEPT) if (!out.has(tag) && t.has(tag)) out.set(tag, t.get(tag)!);
  return writeSfnt(out);
}
