/**
 * Datafork TrueType (`.dfont`): a Macintosh resource fork written to a file's
 * data fork, holding each face as one whole sfnt in an `sfnt` resource.
 *
 * The fork is a data segment and a map. The map's type list names each
 * resource type and points at its reference list; a reference gives a
 * resource's offset into the data segment, where a length precedes its bytes.
 */

import { tagAt } from './tag';

const RESOURCE_HEADER_BYTES = 16;
const TYPE_ENTRY_BYTES = 8;
const REFERENCE_BYTES = 12;

/** Every signature that opens a font file this tier can hand to a parser. */
const FONT_SIGNATURES: ReadonlySet<string> = new Set([
  '\x00\x01\x00\x00', 'true', 'typ1', 'OTTO', 'ttcf', 'wOFF', 'wOF2',
]);

/**
 * Is `bytes` a Datafork TrueType file (`.dfont`)?
 *
 * Unlike every other font format it opens with no signature — just the
 * resource header's four big-endian offsets. It is recognized by those
 * adding up, which is why the signature check has to run first: an sfnt's
 * header bytes are numbers too, and nothing stops them from coincidentally
 * being consistent.
 */
export function isDataForkFont(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < RESOURCE_HEADER_BYTES) return false;
  const view = new DataView(bytes);
  if (FONT_SIGNATURES.has(tagAt(view, 0))) return false;
  const dataOffset = view.getUint32(0);
  const mapOffset = view.getUint32(4);
  const dataLength = view.getUint32(8);
  const mapLength = view.getUint32(12);
  return dataOffset >= RESOURCE_HEADER_BYTES
    && dataOffset + dataLength <= mapOffset
    && mapOffset + mapLength <= bytes.byteLength;
}

/** A count the map stores less one, where an empty list reads as 0xffff. */
const storedCount = (stored: number): number => (stored + 1) & 0xffff;

const overlapping = (): Error =>
  new Error('Datafork TrueType (.dfont) is damaged: two of its sfnt resources overlap.');

const truncated = (): Error =>
  new Error('Datafork TrueType (.dfont) is truncated: its resource map is cut short, or a resource runs past its data.');

/**
 * Each `sfnt` resource of a `.dfont`, in map order, as standalone font bytes.
 * Empty when the fork holds none. Throws when its map or a resource is cut short.
 */
export function sfntResources(bytes: ArrayBuffer): ArrayBuffer[] {
  const view = new DataView(bytes);
  const dataOffset = view.getUint32(0);
  const mapOffset = view.getUint32(4);
  const dataLength = view.getUint32(8);
  const mapEnd = mapOffset + view.getUint32(12);
  /** `count` bytes at `at` lie inside the map. */
  const inMap = (at: number, count: number): boolean => at >= mapOffset && at + count <= mapEnd;

  if (!inMap(mapOffset + 24, 2)) throw truncated();
  const typeList = mapOffset + view.getUint16(mapOffset + 24);
  if (!inMap(typeList, 2)) throw truncated();
  const typeCount = storedCount(view.getUint16(typeList));

  // Resources are copied only once none overlap, so a map naming one resource many times cannot copy more than the file.
  const seen = new Set<number>();
  const ranges: [start: number, end: number][] = [];
  for (let t = 0; t < typeCount; t++) {
    const entry = typeList + 2 + t * TYPE_ENTRY_BYTES;
    if (!inMap(entry, TYPE_ENTRY_BYTES)) throw truncated();
    if (tagAt(view, entry) !== 'sfnt') continue;
    const count = storedCount(view.getUint16(entry + 4));
    const references = typeList + view.getUint16(entry + 6);
    for (let i = 0; i < count; i++) {
      const ref = references + i * REFERENCE_BYTES;
      if (!inMap(ref, REFERENCE_BYTES)) throw truncated();
      // A three-byte offset, behind the one-byte attributes it shares a word with.
      const offset = view.getUint32(ref + 4) & 0xffffff;
      if (offset + 4 > dataLength) throw truncated();
      if (seen.has(offset)) throw overlapping();
      seen.add(offset);
      const start = dataOffset + offset;
      const length = view.getUint32(start);
      if (offset + 4 + length > dataLength) throw truncated();
      ranges.push([start, start + 4 + length]);
    }
  }
  const placed = [...ranges].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < placed.length; i++) if (placed[i]![0] < placed[i - 1]![1]) throw overlapping();
  return ranges.map(([start, end]) => bytes.slice(start + 4, end));
}
