/**
 * A structural check of a font's `CFF ` table, run before opentype.js reads it.
 *
 * opentype.js trusts the table: a top DICT operator given the wrong number of operands hands it an array where it
 * expects an offset, which it adds to a number as a string, and an INDEX at that "offset" then reads byte 0 tens of
 * thousands of times while the string grows. A 2.6 KB face held the parser for a minute. So every INDEX and DICT
 * opentype.js follows from the header, the FDArray's Font DICTs included, is checked here first: inside the table,
 * offsets in order, and each offset operator holding the one integer (two, for `Private`) the format gives it. The
 * charset, Encoding, and FDSelect are held to the table too: opentype.js reads one cut short on into the next table.
 */

import { readDataRegionLayout } from '../variation/itemVariationStore';

/** Top DICT operators whose operands opentype.js reads as offsets, with how many each takes. */
const TOP_OFFSETS = new Map<number, number>([
  [15, 1], // charset
  [16, 1], // Encoding
  [17, 1], // CharStrings
  [18, 2], // Private: size, offset
  [1236, 1], // FDArray (12 36)
  [1237, 1], // FDSelect (12 37)
]);
/** CFF2 Top DICT operators, each an offset holding one integer: CharStrings, FDArray, FDSelect, and vstore. */
const CFF2_TOP_OFFSETS = [17, 1236, 1237, 24] as const;
/** Private DICT `Subrs`, an offset from the Private DICT's start. */
const SUBRS = 19;
/** The CFF2 DICT operator `blend`. */
const BLEND = 23;
/** `charset` and `Encoding` values below these name a predefined set, not an offset. */
const PREDEFINED: Record<number, number> = { 15: 3, 16: 2 };

const bad = (what: string): Error => new Error(`the font's CFF table is damaged: ${what}`);

/** Throws unless the CFF table `cff` (the table's bytes alone) can be read without leaving it, by the version its
 *  header names; one whose header names neither 1 nor 2 is refused. */
export function checkCff(cff: DataView): void {
  if (cff.byteLength < 4) throw bad('its header is cut off');
  const major = cff.getUint8(0);
  if (major === 2) return checkCff2(cff);
  // opentype.js reads every major version below 2 as CFF 1, so a 0 would pass unchecked.
  if (major !== 1) throw bad(`its header names version ${major}`);
  const reads = createReads(cff);
  const names = readIndex(cff, cff.getUint8(2), 'Name INDEX', reads);
  const tops = readIndex(cff, names.end, 'Top DICT INDEX', reads);
  const strings = readIndex(cff, tops.end, 'String INDEX', reads);
  readIndex(cff, strings.end, 'Global Subr INDEX', reads);
  if (tops.items.length !== 1) throw bad(`it holds ${tops.items.length} fonts`);
  const top = readDict(cff, tops.items[0]!, 'Top DICT');
  let glyphs = 0;
  for (const [op, count] of TOP_OFFSETS) {
    const operands = top.get(op);
    if (operands === undefined) continue;
    if (operands.length !== count || !operands.every(Number.isInteger)) throw bad(`Top DICT operator ${op} holds ${operands.join(' ')}`);
    if (isPredefined(op, operands[0]!)) continue;
    if (op === 18) checkPrivate(cff, operands[1]!, operands[0]!, reads);
    else if (operands[0]! < 0 || operands[0]! >= cff.byteLength) throw bad(`Top DICT operator ${op} points past the table`);
    if (op === 17) glyphs = readIndex(cff, operands[0]!, 'CharStrings INDEX', reads).items.length;
    // opentype.js reads each FDArray item as it reads the Top DICT, following its Private and Subrs.
    if (op === 1236) {
      for (const item of readIndex(cff, operands[0]!, 'FDArray INDEX', reads).items) checkFontDict(cff, item, reads);
    }
  }
  if (!top.has(17)) throw bad('it has no CharStrings');
  const [charset, encoding, fdSelect] = [15, 16, 1237].map((op) => top.get(op)?.[0]);
  if (charset !== undefined && !isPredefined(15, charset)) checkCharset(cff, charset, glyphs);
  if (encoding !== undefined && !isPredefined(16, encoding)) checkEncoding(cff, encoding);
  if (fdSelect !== undefined) readFdSelect(cff, fdSelect, glyphs);
}

const isPredefined = (op: number, value: number): boolean =>
  Object.hasOwn(PREDEFINED, op) && value >= 0 && value < PREDEFINED[op]!;

/** Throws unless the custom charset at `at` names every one of `glyphs` inside the table. */
function checkCharset(cff: DataView, at: number, glyphs: number): void {
  const past = () => bad('its charset runs past the table');
  const format = cff.getUint8(at);
  // `.notdef` is in no charset.
  let left = glyphs - 1;
  if (format === 0) {
    if (at + 1 + left * 2 > cff.byteLength) throw past();
  } else if (format === 1 || format === 2) {
    const size = 2 + format;
    for (let range = at + 1; left > 0; range += size) {
      if (range + size > cff.byteLength) throw past();
      left -= 1 + (format === 1 ? cff.getUint8(range + 2) : cff.getUint16(range + 2));
    }
  } else throw bad(`its charset has format ${format}`);
}

/** Throws unless the custom Encoding at `at`, with the supplement its format's high bit announces, lies in the table. */
function checkEncoding(cff: DataView, at: number): void {
  const past = () => bad('its Encoding runs past the table');
  const format = cff.getUint8(at);
  if ((format & 0x7f) > 1) throw bad(`its Encoding has format ${format}`);
  if (at + 2 > cff.byteLength) throw past();
  let end = at + 2 + cff.getUint8(at + 1) * ((format & 0x7f) + 1);
  if (format & 0x80) {
    if (end + 1 > cff.byteLength) throw past();
    end += 1 + cff.getUint8(end) * 3;
  }
  if (end > cff.byteLength) throw past();
}

/** The FDSelect at `at`, which covers `glyphs`: its format, how many entries follow (a glyph's each in format 0, a
 *  range's in 3 and CFF2's 4), and where they start. Throws unless they lie in the table, the ranges' sentinel too. */
export function readFdSelect(
  cff: DataView, at: number, glyphs: number, cff2FontDicts?: number,
): { format: 0 | 3 | 4; count: number; first: number } {
  const past = () => bad('its FDSelect runs past the table');
  if (at < 0 || at >= cff.byteLength) throw past();
  const checkIndex = (fd: number): void => {
    if (cff2FontDicts !== undefined && fd >= cff2FontDicts) throw bad('its FDSelect names a missing Font DICT');
  };
  const format = cff.getUint8(at);
  if (format === 0) {
    if (at + 1 + glyphs > cff.byteLength) throw past();
    if (cff2FontDicts !== undefined) {
      for (let i = 0; i < glyphs; i++) checkIndex(cff.getUint8(at + 1 + i));
    }
    return { format, count: glyphs, first: at + 1 };
  }
  if (format !== 3 && !(format === 4 && cff2FontDicts !== undefined)) throw bad(`its FDSelect has format ${format}`);
  const [countBytes, rangeBytes] = format === 4 ? [4, 6] as const : [2, 3] as const;
  const first = at + 1 + countBytes;
  if (first > cff.byteLength) throw past();
  const count = format === 4 ? cff.getUint32(at + 1) : cff.getUint16(at + 1);
  if (first + count * rangeBytes + countBytes > cff.byteLength) throw past();
  if (cff2FontDicts !== undefined) {
    const glyphAt = (offset: number) => format === 4 ? cff.getUint32(offset) : cff.getUint16(offset);
    const invalidRanges = () => bad('its FDSelect ranges do not cover its glyphs in order');
    const sentinel = glyphAt(first + count * rangeBytes);
    if (sentinel !== glyphs || (count === 0 && glyphs !== 0)) throw invalidRanges();
    let prev = -1;
    for (let i = 0; i < count; i++) {
      const range = first + i * rangeBytes;
      const start = glyphAt(range);
      if ((i === 0 && start !== 0) || start <= prev || start >= sentinel) throw invalidRanges();
      checkIndex(format === 4 ? cff.getUint16(range + 4) : cff.getUint8(range + 2));
      prev = start;
    }
  }
  return { format, count, first };
}

/** CFF2 (`version` 2): a Top DICT the header sizes, then the Global Subr INDEX, with INDEX counts four bytes wide. */
function checkCff2(cff: DataView): void {
  if (cff.byteLength < 5) throw bad('its header is cut off');
  const headerSize = cff.getUint8(2);
  const topEnd = headerSize + cff.getUint16(3);
  if (headerSize < 5 || topEnd > cff.byteLength) throw bad('its Top DICT runs past the table');
  const reads = createReads(cff);
  readIndex(cff, topEnd, 'Global Subr INDEX', reads, 2);
  const top = readDict(cff, [headerSize, topEnd], 'Top DICT', 2);
  let glyphs = 0;
  let fontDicts = 0;
  for (const op of CFF2_TOP_OFFSETS) {
    const operands = top.get(op);
    if (operands === undefined) continue;
    if (operands.length !== 1 || !Number.isInteger(operands[0])) throw bad(`Top DICT operator ${op} holds ${operands.join(' ')}`);
    if (operands[0]! < 0 || operands[0]! >= cff.byteLength) throw bad(`Top DICT operator ${op} points past the table`);
    if (op === 17) glyphs = readIndex(cff, operands[0]!, 'CharStrings INDEX', reads, 2).items.length;
    if (op === 1236) {
      const { items } = readIndex(cff, operands[0]!, 'FDArray INDEX', reads, 2);
      fontDicts = items.length;
      for (const item of items) checkFontDict(cff, item, reads, 2);
    }
  }
  if (!top.has(17)) throw bad('it has no CharStrings');
  if (!top.has(1236)) throw bad('it has no FDArray');
  const fdSelect = top.get(1237)?.[0];
  if (fdSelect !== undefined) readFdSelect(cff, fdSelect, glyphs, fontDicts);
  else if (glyphs > 0 && fontDicts === 0) throw bad('it has no Font DICT for its glyphs');
  const store = top.get(24)?.[0];
  if (store !== undefined) readCff2VariationStore(cff, store);
}

/** The bounded ItemVariationStore of a CFF2 VariationStore. */
export function readCff2VariationStore(cff: DataView, at: number): DataView {
  const past = () => bad('its variation store runs past the table');
  const start = at + 2;
  if (at < 0 || start > cff.byteLength) throw past();
  const length = cff.getUint16(at);
  const remaining = cff.byteLength - start;
  if (length !== 0xffff && length > remaining) throw past();
  const store = new DataView(cff.buffer, cff.byteOffset + start, length === 0xffff ? remaining : length);
  if (!readDataRegionLayout(store, 0)) throw bad('its variation store cannot be read: incomplete or invalid data');
  return store;
}

/**
 * What one check has read. A Private DICT or Local Subr INDEX that several Font DICTs name is read once, and the items
 * of every INDEX read are counted against the table's size: each takes an offset of at least a byte, so INDEXes that
 * name more items than the table has bytes lie over one another, and reading them would cost its size squared.
 */
export interface Reads { left: number; privateBytesLeft: number; privates: Set<string>; subrs: Set<number> }

export const createReads = (cff: DataView): Reads => ({ left: cff.byteLength, privateBytesLeft: cff.byteLength, privates: new Set(), subrs: new Set() });

function checkFontDict(cff: DataView, item: [number, number], reads: Reads, version: 1 | 2 = 1): void {
  const operands = readDict(cff, item, 'FDArray Font DICT', version).get(18);
  if (operands === undefined) return;
  if (operands.length !== 2 || !operands.every(Number.isInteger)) throw bad(`Font DICT operator 18 holds ${operands.join(' ')}`);
  checkPrivate(cff, operands[1]!, operands[0]!, reads, version);
}

function checkPrivate(cff: DataView, at: number, size: number, reads: Reads, version: 1 | 2 = 1): void {
  if (at < 0 || size < 0 || at + size > cff.byteLength) throw bad('its Private DICT runs past the table');
  const key = `${at}:${size}`;
  if (reads.privates.has(key)) return;
  reads.privates.add(key);
  reads.privateBytesLeft -= size;
  if (reads.privateBytesLeft < 0) throw bad('its Private DICTs read more bytes than the table holds');
  const subrs = readDict(cff, [at, at + size], 'Private DICT', version).get(SUBRS);
  if (subrs === undefined) return;
  if (subrs.length !== 1 || !Number.isInteger(subrs[0])) throw bad(`Private DICT Subrs holds ${subrs.join(' ')}`);
  if (reads.subrs.has(at + subrs[0]!)) return;
  reads.subrs.add(at + subrs[0]!);
  readIndex(cff, at + subrs[0]!, 'Local Subr INDEX', reads, version);
}

/** An INDEX at `at`: each item's `[start, end)`, and where the INDEX ends. A CFF2 INDEX counts in four bytes. */
export function readIndex(
  cff: DataView, at: number, what: string, reads: Reads, version: 1 | 2 = 1,
): { items: [number, number][]; end: number } {
  const past = () => bad(`its ${what} runs past the table`);
  const countBytes = version === 2 ? 4 : 2;
  if (at < 0 || at + countBytes > cff.byteLength) throw past();
  const count = version === 2 ? cff.getUint32(at) : cff.getUint16(at);
  if (count === 0) return { items: [], end: at + countBytes };
  if (at + countBytes + 1 > cff.byteLength) throw past();
  const size = cff.getUint8(at + countBytes);
  if (size < 1 || size > 4) throw bad(`its ${what} has offsets ${size} bytes wide`);
  const offsetsAt = at + countBytes + 1;
  const base = offsetsAt + (count + 1) * size - 1;
  if (base + 1 > cff.byteLength) throw past();
  reads.left -= count;
  if (reads.left < 0) throw bad('its INDEXes name more items than the table has bytes');
  const offset = (i: number): number => {
    let v = 0;
    for (let b = 0; b < size; b++) v = v * 256 + cff.getUint8(offsetsAt + i * size + b);
    return v;
  };
  const items: [number, number][] = [];
  let prev = offset(0);
  if (prev !== 1) throw bad(`its ${what} starts at offset ${prev}`);
  for (let i = 1; i <= count; i++) {
    const next = offset(i);
    if (next < prev || base + next > cff.byteLength) throw past();
    items.push([base + prev, base + next]);
    prev = next;
  }
  return { items, end: base + prev };
}

/** A DICT's operators, each with its operands; a two-byte operator `12 n` is keyed `1200 + n`. CFF2 adds operators up
 *  to 27, among them `blend`, which keeps the first of its operands as many as its last one names, as opentype.js does. */
export function readDict(cff: DataView, [start, end]: [number, number], what: string, version: 1 | 2 = 1): Map<number, number[]> {
  const out = new Map<number, number[]>();
  let operands: number[] = [];
  let at = start;
  const byte = (): number => {
    if (at >= end) throw bad(`its ${what} is cut off inside an operand`);
    return cff.getUint8(at++);
  };
  while (at < end) {
    const b0 = byte();
    if (version === 2 && b0 === BLEND) {
      const kept = operands.pop();
      if (kept !== undefined && operands.length > kept) operands.length = Math.max(0, Math.floor(kept));
    } else if (b0 <= (version === 2 ? 27 : 21)) {
      out.set(b0 === 12 ? 1200 + byte() : b0, operands);
      operands = [];
    } else if (b0 === 28) operands.push(((byte() << 8) | byte()) << 16 >> 16);
    else if (b0 === 29) operands.push((byte() << 24) | (byte() << 16) | (byte() << 8) | byte());
    else if (b0 === 30) {
      for (let n = byte(); (n & 0x0f) !== 0x0f && (n >> 4) !== 0x0f; n = byte());
      // A real is never an offset; any fraction stands in for it.
      operands.push(0.5);
    } else if (b0 >= 32 && b0 <= 246) operands.push(b0 - 139);
    else if (b0 >= 247 && b0 <= 250) operands.push((b0 - 247) * 256 + byte() + 108);
    else if (b0 >= 251 && b0 <= 254) operands.push(-(b0 - 251) * 256 - byte() - 108);
    else throw bad(`its ${what} holds the reserved byte ${b0}`);
  }
  return out;
}
