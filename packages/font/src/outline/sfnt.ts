/**
 * TrueType/OpenType collection unpacking.
 *
 * `queryLocalFonts()` hands back the font file behind a face, and on macOS
 * many of them — Helvetica, Times, Courier, Menlo — are `.ttc` collections
 * holding every weight and style in a single file with one shared glyph
 * store. A collection's header is `ttcf` rather than an sfnt version, so
 * opentype.js throws on it.
 *
 * A collection is N table directories over one pool of tables: pick the
 * directory whose PostScript name matches the face we were asked for, then
 * re-emit it as a standalone sfnt with the tables copied and the offsets
 * rewritten. This runs before anything parses, so it is parser-agnostic.
 * fontkit handles `.ttc` and `.dfont` natively, but is ~5.6 MB unpacked
 * across nine dependencies.
 *
 * `.dfont` (Datafork TrueType) is the other container: whole fonts inside a
 * Macintosh resource map, read by `dataFork.ts` and selected here by the same
 * PostScript name.
 */

import { isDataForkFont, sfntResources } from './dataFork';
import { tagAt } from './tag';

export { isDataForkFont };

const SFNT_HEADER_BYTES = 12;
const TABLE_RECORD_BYTES = 16;

/** Is `bytes` a font collection rather than a single font? */
export function isFontCollection(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 4) return false;
  return tagAt(new DataView(bytes), 0) === 'ttcf';
}

interface TableRecord { tag: string; offset: number; length: number; checksum: number }

const truncatedDirectory = (): Error => new Error('font collection is truncated: a table directory runs past the end of the file');

function readTableDirectory(view: DataView, dirOffset: number): TableRecord[] {
  if (dirOffset + SFNT_HEADER_BYTES > view.byteLength) throw truncatedDirectory();
  const numTables = view.getUint16(dirOffset + 4);
  if (dirOffset + SFNT_HEADER_BYTES + numTables * TABLE_RECORD_BYTES > view.byteLength) throw truncatedDirectory();
  const records: TableRecord[] = [];
  for (let i = 0; i < numTables; i++) {
    const at = dirOffset + SFNT_HEADER_BYTES + i * TABLE_RECORD_BYTES;
    records.push({
      tag: tagAt(view, at),
      checksum: view.getUint32(at + 4),
      offset: view.getUint32(at + 8),
      length: view.getUint32(at + 12),
    });
  }
  return records;
}

/** The bytes of table `tag` in a single font, or `null` when it has none or its directory or the table runs past the
 *  end of the file. */
export function tableOf(bytes: ArrayBuffer, tag: string): DataView | null {
  const view = new DataView(bytes);
  try {
    const r = readTableDirectory(view, 0).find((t) => t.tag === tag);
    return r && r.offset + r.length <= bytes.byteLength ? new DataView(bytes, r.offset, r.length) : null;
  } catch {
    return null;
  }
}

/**
 * Throws unless each of `tags` is listed at most once in a single font's directory and lies inside the file. `tableOf`
 * reads the first record with a tag and none that runs past the end, while opentype.js reads the last one at its
 * offset whatever its length, so for such a table a check run ahead of opentype.js would read other bytes than it
 * parses. Other tables may lie anywhere: one that nothing reads costs nothing.
 */
export function checkTableRecords(bytes: ArrayBuffer, tags: readonly string[]): void {
  let records: TableRecord[];
  try {
    records = readTableDirectory(new DataView(bytes), 0);
  } catch {
    throw new Error('the font is truncated: its table directory runs past the end of the file');
  }
  const seen = new Set<string>();
  for (const r of records) {
    if (!tags.includes(r.tag)) continue;
    if (seen.has(r.tag)) throw new Error(`the font is damaged: table "${r.tag}" is listed twice`);
    if (r.offset + r.length > bytes.byteLength) {
      throw new Error(`the font is truncated: table "${r.tag}" runs past the end of the file`);
    }
    seen.add(r.tag);
  }
}

/** The PostScript name of a single font, or `null` when it carries none or its `name` table cannot be read. */
export function postScriptNameOf(bytes: ArrayBuffer): string | null {
  return memberName(new DataView(bytes), 0);
}

/** The PostScript name of the member whose directory is at `dirOffset`, or `null` when it carries none or its
 *  directory or `name` table runs past the end of the file: a member that cannot be read leaves the rest selectable. */
function memberName(view: DataView, dirOffset: number): string | null {
  try {
    return postScriptNameAt(view, readTableDirectory(view, dirOffset));
  } catch {
    return null;
  }
}

/**
 * {@link memberName} for each member of a collection, reading a directory or `name` table that several members
 * share once. Throws once the members' directories and `name` tables, laid over one another, list more records than
 * the file has bytes: the same bytes read once per member would otherwise cost the square of the file's size.
 */
function createMemberNamer(view: DataView): (dirOffset: number) => string | null {
  let left = view.byteLength;
  const spend = (records: number): void => {
    left -= records;
    if (left < 0) {
      throw new Error('font collection is damaged: its members\' directories and name tables list more records than '
        + 'the file holds');
    }
  };
  const byDir = new Map<number, string | null>();
  const byTable = new Map<string, string | null>();
  return (dirOffset) => {
    if (byDir.has(dirOffset)) return byDir.get(dirOffset)!;
    let records: TableRecord[] = [];
    try {
      records = readTableDirectory(view, dirOffset);
    } catch { /* a member that cannot be read leaves the rest selectable */ }
    spend(records.length);
    const table = records.find((r) => r.tag === 'name');
    const key = table ? `${table.offset}:${table.length}` : '';
    if (table && !byTable.has(key)) {
      if (table.length >= 6 && table.offset + table.length <= view.byteLength) {
        spend(Math.min(view.getUint16(table.offset + 2), Math.floor((table.length - 6) / 12)));
      }
      byTable.set(key, postScriptNameAt(view, records));
    }
    const name = table ? byTable.get(key)! : null;
    byDir.set(dirOffset, name);
    return name;
  };
}

/**
 * PostScript name (`name` table, nameID 6) of a sub-font, or `null` when it carries none: the first such record that
 * lies inside the `name` table and is not empty. Unicode and Windows records are UTF-16BE; any other is read a byte
 * a character, which is right for the ASCII the specification asks of a PostScript name.
 */
function postScriptNameAt(view: DataView, records: readonly TableRecord[]): string | null {
  const name = records.find((r) => r.tag === 'name');
  if (!name || name.length < 6 || name.offset + name.length > view.byteLength) return null;
  const base = name.offset;
  const end = base + name.length;
  const count = view.getUint16(base + 2);
  const stringOffset = view.getUint16(base + 4);
  for (let i = 0; i < count && base + 6 + (i + 1) * 12 <= end; i++) {
    const rec = base + 6 + i * 12;
    if (view.getUint16(rec + 6) !== 6) continue; // nameID 6 === PostScript name
    const platform = view.getUint16(rec);
    const length = view.getUint16(rec + 8);
    const start = base + stringOffset + view.getUint16(rec + 10);
    if (start + length > end) continue;
    const wide = platform === 0 || platform === 3;
    let out = '';
    for (let b = 0; b + (wide ? 1 : 0) < length; b += wide ? 2 : 1) {
      const code = wide ? view.getUint16(start + b) : view.getUint8(start + b);
      if (code !== 0) out += String.fromCharCode(code);
    }
    if (out.length > 0) return out;
  }
  return null;
}

/** Throws unless each table is listed once and no two share bytes, so a member's copy is no larger than its file. */
function checkDistinctTables(records: readonly TableRecord[]): void {
  const tags = new Set<string>();
  for (const r of records) {
    if (tags.has(r.tag)) throw new Error(`font collection is damaged: table "${r.tag}" is listed twice in one member`);
    tags.add(r.tag);
  }
  const placed = records.filter((r) => r.length > 0).sort((a, b) => a.offset - b.offset);
  for (let i = 1; i < placed.length; i++) {
    const [prev, next] = [placed[i - 1]!, placed[i]!];
    if (next.offset < prev.offset + prev.length) {
      throw new Error(`font collection is damaged: tables "${prev.tag}" and "${next.tag}" of one member overlap`);
    }
  }
}

/** Re-emit the table directory at `dirOffset` as a standalone sfnt buffer. */
function extractFont(source: ArrayBuffer, view: DataView, dirOffset: number): ArrayBuffer {
  const records = readTableDirectory(view, dirOffset);
  // Tables are copied 4-byte aligned, which is what the format requires and
  // what every checksum in the directory was computed over.
  const padded = (n: number): number => (n + 3) & ~3;
  let total = SFNT_HEADER_BYTES + records.length * TABLE_RECORD_BYTES;
  for (const r of records) {
    if (r.offset + r.length > source.byteLength) {
      throw new Error(`font collection is truncated: table "${r.tag}" runs past the end of the file`);
    }
    total += padded(r.length);
  }
  checkDistinctTables(records);

  const out = new ArrayBuffer(total);
  const dst = new DataView(out);
  const dstBytes = new Uint8Array(out);
  const srcBytes = new Uint8Array(source);

  dst.setUint32(0, view.getUint32(dirOffset));           // sfntVersion
  dst.setUint16(4, records.length);
  // searchRange / entrySelector / rangeShift are a binary-search hint over the
  // table records. Recomputed rather than copied: the member directory's
  // values describe its own table count, which is usually but not always the
  // same, and a wrong hint is a parser walking off the end of the directory.
  const entrySelector = Math.floor(Math.log2(records.length));
  const searchRange = 2 ** entrySelector * 16;
  dst.setUint16(6, searchRange);
  dst.setUint16(8, entrySelector);
  dst.setUint16(10, records.length * 16 - searchRange);

  let cursor = SFNT_HEADER_BYTES + records.length * TABLE_RECORD_BYTES;
  records.forEach((r, i) => {
    const at = SFNT_HEADER_BYTES + i * TABLE_RECORD_BYTES;
    for (let b = 0; b < 4; b++) dst.setUint8(at + b, r.tag.charCodeAt(b));
    dst.setUint32(at + 4, r.checksum);
    dst.setUint32(at + 8, cursor);
    dst.setUint32(at + 12, r.length);
    dstBytes.set(srcBytes.subarray(r.offset, r.offset + r.length), cursor);
    cursor += padded(r.length);
  });
  return out;
}

/**
 * Standalone font bytes for one member of a collection or a `.dfont`.
 *
 * `postScriptName` selects the member, and the first is returned when it is
 * absent. When it matches nothing, an empty name included, `matched` is false
 * and no member is cut out. `names` lists every member's PostScript name. A
 * single font passes through unchanged.
 */
export function sfntFromCollection(
  bytes: ArrayBuffer,
  postScriptName?: string,
):
  | { bytes: ArrayBuffer; matched: true; names: readonly (string | null)[] }
  | { bytes: null; matched: false; names: readonly (string | null)[] } {
  const members = membersOf(bytes);
  if (!members) return { bytes, matched: true, names: [] };
  const names = members.map((m) => m.name);
  const at = postScriptName === undefined ? 0 : names.indexOf(postScriptName);
  return at < 0 ? { bytes: null, matched: false, names } : { bytes: members[at].bytes(), matched: true, names };
}

/**
 * The PostScript name of each member of a collection or a `.dfont`, in file order, without cutting any member out:
 * `null` for one that carries none or whose `name` table cannot be read. Empty for a single font.
 */
export function collectionNamesOf(bytes: ArrayBuffer): readonly (string | null)[] {
  return membersOf(bytes)?.map((m) => m.name) ?? [];
}

interface Member { name: string | null; bytes: () => ArrayBuffer }

/** The fonts a container holds, or `null` when `bytes` is a single font. */
function membersOf(bytes: ArrayBuffer): Member[] | null {
  if (isDataForkFont(bytes)) {
    const fonts = sfntResources(bytes);
    if (fonts.length === 0) throw new Error('Datafork TrueType (.dfont) holds no sfnt resource.');
    return fonts.map((font) => ({ name: memberName(new DataView(font), 0), bytes: () => font }));
  }
  if (!isFontCollection(bytes)) return null;

  const view = new DataView(bytes);
  if (bytes.byteLength < 12) throw new Error('font collection is truncated: its header runs past the end of the file');
  const numFonts = view.getUint32(8);
  if (numFonts === 0) throw new Error('font collection contains no fonts');
  if (12 + numFonts * 4 > bytes.byteLength) {
    throw new Error('font collection is truncated: its member offsets run past the end of the file');
  }

  const members: Member[] = [];
  const nameOf = createMemberNamer(view);
  for (let i = 0; i < numFonts; i++) {
    const dirOffset = view.getUint32(12 + i * 4);
    members.push({
      name: nameOf(dirOffset),
      bytes: () => extractFont(bytes, view, dirOffset),
    });
  }
  return members;
}
