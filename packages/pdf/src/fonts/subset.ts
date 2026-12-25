/**
 * A TrueType font program cut down to the glyphs one document draws.
 *
 * Glyph ids do not move: an unused glyph keeps its slot with an empty outline, so the face's own
 * ids stay valid (`/CIDToGIDMap` is `/Identity` unless a code differs from its glyph id, when
 * `embedFont` writes a mapping stream). The tables kept are the ones
 * ISO 32000 lists for an embedded TrueType program (9.9); `cmap`, `name`, `post` and the layout
 * tables are dropped, since a CID-keyed font is addressed by glyph id alone.
 */

import { maxOf } from '@weasel-js/geom';

const KEPT = ['cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep'];
const REQUIRED = ['glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp'];

// Composite glyph component flags (OpenType `glyf`).
const ARG_1_AND_2_ARE_WORDS = 0x0001;
const WE_HAVE_A_SCALE = 0x0008;
const MORE_COMPONENTS = 0x0020;
const WE_HAVE_AN_X_AND_Y_SCALE = 0x0040;
const WE_HAVE_A_TWO_BY_TWO = 0x0080;
const WE_HAVE_INSTRUCTIONS = 0x0100;

// Simple glyph point flags (OpenType `glyf`).
const X_SHORT = 0x02;
const Y_SHORT = 0x04;
const REPEAT = 0x08;
const X_SAME = 0x10;
const Y_SAME = 0x20;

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

const truncated = () => new Error('pdf: a TrueType glyph runs past its end');

/** Throws unless a simple glyph's contours, instructions, flags, and coordinates lie inside it. */
function checkSimple(v: DataView, contours: number): void {
  let at = 10 + contours * 2;
  if (at + 2 > v.byteLength) throw truncated();
  const points = contours > 0 ? v.getUint16(at - 2) + 1 : 0;
  at += 2 + v.getUint16(at);
  let coords = 0;
  for (let p = 0; p < points;) {
    if (at >= v.byteLength) throw truncated();
    const flag = v.getUint8(at++);
    let n = 1;
    if (flag & REPEAT) {
      if (at >= v.byteLength) throw truncated();
      n += v.getUint8(at++);
    }
    n = Math.min(n, points - p);
    coords += n * ((flag & X_SHORT ? 1 : flag & X_SAME ? 0 : 2) + (flag & Y_SHORT ? 1 : flag & Y_SAME ? 0 : 2));
    p += n;
  }
  if (at + coords > v.byteLength) throw truncated();
}

/** The glyph ids a composite glyph's components name; empty for a simple or empty glyph. Throws on a
 *  glyph whose header, points, components, or instructions run past its end. */
function componentsOf(glyph: Uint8Array): number[] {
  if (glyph.byteLength === 0) return [];
  if (glyph.byteLength < 10) throw truncated();
  const v = viewOf(glyph);
  const contours = v.getInt16(0);
  if (contours >= 0) {
    checkSimple(v, contours);
    return [];
  }
  const out: number[] = [];
  let at = 10;
  let flags: number;
  do {
    if (at + 4 > glyph.byteLength) throw truncated();
    flags = v.getUint16(at);
    out.push(v.getUint16(at + 2));
    at += 4 + (flags & ARG_1_AND_2_ARE_WORDS ? 4 : 2);
    if (flags & WE_HAVE_A_SCALE) at += 2;
    else if (flags & WE_HAVE_AN_X_AND_Y_SCALE) at += 4;
    else if (flags & WE_HAVE_A_TWO_BY_TWO) at += 8;
    if (at > glyph.byteLength) throw truncated();
  } while (flags & MORE_COMPONENTS);
  if (flags & WE_HAVE_INSTRUCTIONS) {
    if (at + 2 > glyph.byteLength || at + 2 + v.getUint16(at) > glyph.byteLength) throw truncated();
  }
  return out;
}

/** `used`, `.notdef` and every component they reach, inside the face's glyph count. */
function closure(used: Iterable<number>, glyf: Uint8Array, ranges: [number, number][]): Set<number> {
  const keep = new Set<number>();
  const queue = [0, ...used];
  while (queue.length > 0) {
    const gid = queue.pop()!;
    if (keep.has(gid) || gid < 0 || gid >= ranges.length) continue;
    keep.add(gid);
    const [start, end] = ranges[gid]!;
    queue.push(...componentsOf(glyf.subarray(start, end)));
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
 * one of the face's glyphs.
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
  for (const [start, end] of glyphRanges(t, numGlyphs)) {
    if (start > end || end > glyf.byteLength) throw bad('glyph runs outside its "glyf" table');
    for (const part of componentsOf(glyf.subarray(start, end))) {
      if (part >= numGlyphs) throw bad(`composite glyph names glyph ${part}, past its last glyph ${numGlyphs - 1}`);
    }
  }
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
  const keep = closure(used, glyf, ranges);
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
