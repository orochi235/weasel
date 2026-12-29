/**
 * A `CFF2` font's glyph outlines at one instance, read from the sfnt's bytes. opentype.js blends a CFF2 glyph from
 * user coordinates it normalizes itself, with state held on the parsed font and its glyphs, which faces share; this
 * reader takes the face's own normalized coordinates, the ones its advances, kerning and metrics use.
 */

import { createReads, readDict, readFdSelect, readIndex } from '../cffCheck';
import { tableOf } from '../sfnt';
import { type CubicSink, drawCharstring } from './cff2Charstring';
import { inRange } from './inRange';
import { dataRegionScalars } from './itemVariationStore';

/** Top DICT and Private DICT operators read here. */
const CHARSTRINGS = 17;
const FDARRAY = 1236;
const FDSELECT = 1237;
const VSTORE = 24;
const PRIVATE = 18;
const SUBRS = 19;
const VSINDEX = 22;

/** One Font DICT's local subroutines and the variation data its charstrings start from. */
interface FontDict { subrs: [number, number][]; vsindex: number }

/** A `CFF2` font's outlines at one instance. */
export interface Cff2Outlines {
  /** Draws glyph `gid` into `path`, scaled by `scale` and y down. Throws when its charstring, or a subroutine it
   *  calls, cannot be read. */
  draw(gid: number, scale: number, path: CubicSink): void;
}

/** The `CFF2` table of `sfnt`, by its tag or a `CFF ` table whose header names version 2, as opentype.js reads one. */
export function cff2TableOf(sfnt: ArrayBuffer): DataView | null {
  const table = tableOf(sfnt, 'CFF2') ?? tableOf(sfnt, 'CFF ');
  return table && table.byteLength >= 5 && table.getUint8(0) === 2 ? table : null;
}

/**
 * The outlines of `cff`, a `CFF2` table, at normalized `coords` (all zeros, the default instance, when `undefined`).
 * Throws when the table's structure cannot be read; `checkCff` refuses such a face before this runs.
 */
export function cff2Outlines(cff: DataView, coords: readonly number[] | undefined): Cff2Outlines {
  const headerSize = cff.getUint8(2);
  const topEnd = headerSize + cff.getUint16(3);
  const reads = createReads(cff);
  const globalSubrs = readIndex(cff, topEnd, 'Global Subr INDEX', reads, 2).items;
  const top = readDict(cff, [headerSize, topEnd], 'Top DICT', 2);
  const offset = (op: number): number | undefined => top.get(op)?.[0];
  const charStrings = readIndex(cff, offset(CHARSTRINGS)!, 'CharStrings INDEX', reads, 2).items;
  const fonts = readIndex(cff, offset(FDARRAY)!, 'FDArray INDEX', reads, 2).items
    .map(fontDictReader(cff, reads));
  const fdOf = fdSelect(cff, offset(FDSELECT), charStrings.length, fonts.length);
  const vstore = offset(VSTORE);
  const regions = vstore === undefined ? null : variationRegions(cff, vstore, coords);
  if (vstore !== undefined && !regions) throw new Error('the font\'s CFF2 variation store cannot be read');
  return {
    draw(gid, scale, path) {
      const charString = charStrings[gid];
      if (!charString) throw new Error(`the font's CFF2 table has no charstring for glyph ${gid}`);
      const font = fonts[fdOf(gid)];
      if (!font) throw new Error(`glyph ${gid} names a Font DICT the CFF2 table does not hold`);
      drawCharstring(cff, charString, {
        globalSubrs, localSubrs: font.subrs, vsindex: font.vsindex,
        // An absent store has no regions: every blend keeps its default values.
        regions: regions ?? ((outer) => (outer === 0 ? [] : null)),
      }, scale, path);
    },
  };
}

function variationRegions(cff: DataView, at: number, coords: readonly number[] | undefined) {
  return inRange(() => {
    const length = cff.getUint16(at);
    const start = at + 2;
    const remaining = cff.byteLength - start;
    if (length !== 0xffff && length > remaining) return null;
    const store = new DataView(cff.buffer, cff.byteOffset + start, length === 0xffff ? remaining : length);
    return dataRegionScalars(store, 0, coords);
  });
}

/** Reads Font DICTs, each Private DICT and Local Subr INDEX once however many of them share it, as `checkCff` counts them. */
function fontDictReader(cff: DataView, reads: ReturnType<typeof createReads>): (item: [number, number]) => FontDict {
  const privates = new Map<string, FontDict>();
  const subrsAt = new Map<number, FontDict['subrs']>();
  const subrsOf = (at: number): FontDict['subrs'] => {
    const known = subrsAt.get(at);
    if (known) return known;
    const { items } = readIndex(cff, at, 'Local Subr INDEX', reads, 2);
    subrsAt.set(at, items);
    return items;
  };
  return (item) => {
    const priv = readDict(cff, item, 'FDArray Font DICT', 2).get(PRIVATE);
    if (!priv) return { subrs: [], vsindex: 0 };
    const [size, at] = priv as [number, number];
    const key = `${at}:${size}`;
    const known = privates.get(key);
    if (known) return known;
    const dict = readDict(cff, [at, at + size], 'Private DICT', 2);
    const subrs = dict.get(SUBRS);
    const font = { subrs: subrs ? subrsOf(at + subrs[0]!) : [], vsindex: dict.get(VSINDEX)?.[0] ?? 0 };
    privates.set(key, font);
    return font;
  };
}

/** Which Font DICT each glyph uses: FDSelect format 0, 3 or 4, or the first for every glyph without one. */
function fdSelect(cff: DataView, at: number | undefined, glyphs: number, fontDicts: number): (gid: number) => number {
  if (at === undefined) return () => 0;
  const { format, count, first } = readFdSelect(cff, at, glyphs, fontDicts);
  if (format === 0) return (gid) => cff.getUint8(first + gid);
  const wide = format === 4;
  const size = wide ? 6 : 3;
  const start = (i: number) => (wide ? cff.getUint32(first + i * size) : cff.getUint16(first + i * size));
  const fd = (i: number) => (wide ? cff.getUint16(first + i * size + 4) : cff.getUint8(first + i * size + 2));
  return (gid) => {
    let lo = 0;
    let hi = count - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const end = mid + 1 < count ? start(mid + 1) : wide ? cff.getUint32(first + count * size) : cff.getUint16(first + count * size);
      if (gid < start(mid)) hi = mid - 1;
      else if (gid >= end) lo = mid + 1;
      else return fd(mid);
    }
    return -1;
  };
}
