/**
 * A check of the `cmap` subtable opentype.js will read, run before it does.
 *
 * opentype.js writes one entry per code point a segment or group names, and trusts the counts: a format 12 group
 * whose end a damaged byte moves to 0xffffffff writes until the heap runs out, and overlapping format 4 segments
 * write hundreds of times what the face maps. So the subtable is refused when its segments, groups, or glyph ids run
 * past its own declared length or the table, where opentype.js would read a neighbor's bytes, or when it names more code
 * points than its format can map.
 */

const bad = (what: string): Error => new Error(`the font's cmap table is damaged: ${what}`);

/** Code points a format 4 subtable can map, and a format 12 or 13 one. */
const BMP = 0x10000;
const UNICODE = 0x110000;

/** Throws unless the subtable of `cmap` (the table's bytes alone) that opentype.js picks names at most the code points
 *  its format can map, inside its declared length. A table it picks no subtable from passes: opentype.js refuses it itself. */
export function checkCmap(cmap: DataView): void {
  const at = pickedSubtable(cmap);
  if (at === null) return;
  if (at + 2 > cmap.byteLength) throw bad('its subtable is cut off');
  const format = cmap.getUint16(at);
  if (format === 0) {
    if (at + 6 + 256 > subtableEnd(cmap, at, 2)) throw bad('its format 0 glyph ids run past the subtable');
  } else if (format === 4) checkSegments(cmap, at, subtableEnd(cmap, at, 2));
  else if (format === 12 || format === 13) checkGroups(cmap, at, subtableEnd(cmap, at, 4), format);
}

/** Where the subtable at `at` ends: by its length field, which follows the format in 2 bytes, or in 4 behind 2 reserved,
 *  and never past the table. */
function subtableEnd(cmap: DataView, at: number, lengthBytes: 2 | 4): number {
  const field = at + lengthBytes;
  if (field + lengthBytes > cmap.byteLength) throw bad('its subtable is cut off');
  return Math.min(at + (lengthBytes === 2 ? cmap.getUint16(field) : cmap.getUint32(field)), cmap.byteLength);
}

function checkSegments(cmap: DataView, at: number, end: number): void {
  const past = () => bad('its format 4 segments run past the subtable');
  if (at + 16 > end) throw past();
  const segCount = cmap.getUint16(at + 6) >> 1;
  if (at + 16 + segCount * 8 > end) throw past();
  let total = 0;
  // opentype.js skips the last segment, which maps only U+FFFF.
  for (let i = 0; i < segCount - 1; i++) {
    const last = cmap.getUint16(at + 14 + i * 2);
    const first = cmap.getUint16(at + 16 + segCount * 2 + i * 2);
    if (last < first) continue;
    total += last - first + 1;
    const rangeAt = at + 16 + segCount * 6 + i * 2;
    const rangeOffset = cmap.getUint16(rangeAt);
    // The offset counts from its own word to the first code point's glyph id.
    if (rangeOffset !== 0 && rangeAt + rangeOffset + (last - first) * 2 + 2 > end) {
      throw bad('its format 4 glyph ids run past the subtable');
    }
  }
  if (total > BMP) throw bad(`its format 4 segments name ${total} code points`);
}

function checkGroups(cmap: DataView, at: number, end: number, format: 12 | 13): void {
  const past = () => bad(`its format ${format} groups run past the subtable`);
  if (at + 16 > end) throw past();
  const groups = cmap.getUint32(at + 12);
  if (at + 16 + groups * 12 > end) throw past();
  let total = 0;
  for (let i = 0; i < groups; i++) {
    const start = cmap.getUint32(at + 16 + i * 12);
    const last = cmap.getUint32(at + 20 + i * 12);
    total += Math.max(0, last - start + 1);
    if (total > UNICODE) throw bad(`its format ${format} groups name more than ${UNICODE} code points`);
    if (start >= UNICODE || last >= UNICODE) throw bad(`its format ${format} group names a code point outside Unicode`);
  }
}

const PLATFORM_0 = [0, 1, 2, 3, 4, 6];
const PLATFORM_3 = [0, 1, 10];

/** Where the subtable opentype.js 2 reads starts: the last encoding record, by its order, of a Unicode or Macintosh
 *  Roman encoding, past any whose offset is 0. */
function pickedSubtable(cmap: DataView): number | null {
  if (cmap.byteLength < 4) throw bad('its header is cut off');
  const count = cmap.getUint16(2);
  if (4 + count * 8 > cmap.byteLength) throw bad('its encoding records run past the table');
  for (let i = count - 1; i >= 0; i--) {
    const rec = 4 + i * 8;
    const platform = cmap.getUint16(rec);
    const encoding = cmap.getUint16(rec + 2);
    if ((platform === 3 && PLATFORM_3.includes(encoding)) || (platform === 0 && PLATFORM_0.includes(encoding))
      || (platform === 1 && encoding === 0)) {
      const at = cmap.getUint32(rec + 4);
      if (at === 0) continue;
      if (at >= cmap.byteLength) throw bad('its subtable starts past the table');
      return at;
    }
  }
  return null;
}
