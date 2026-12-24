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
import { decodeName, nameRecordCount, nameRecords } from './nameTable';
import { tagAt } from './tag';
import { writeSfnt } from './writeSfnt';

export { isDataForkFont };

const SFNT_HEADER_BYTES = 12;
const TABLE_RECORD_BYTES = 16;

/** Is `bytes` a font collection rather than a single font? */
export function isFontCollection(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 4) return false;
  return tagAt(new DataView(bytes), 0) === 'ttcf';
}

interface TableRecord { tag: string; offset: number; length: number }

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

/** The tag of each table a single font lists. Throws when its directory is cut short. */
export const tableTags = (bytes: ArrayBuffer): string[] => readTableDirectory(new DataView(bytes), 0).map((r) => r.tag);

/** `bytes`, a single font, with the tables `tags` names left where they are under a tag nothing reads. */
export function withTablesHidden(bytes: ArrayBuffer, tags: readonly string[]): ArrayBuffer {
  const records = readTableDirectory(new DataView(bytes), 0);
  if (!records.some((r) => tags.includes(r.tag))) return bytes;
  const out = bytes.slice(0);
  const view = new DataView(out);
  records.forEach((r, i) => { if (tags.includes(r.tag)) view.setUint32(SFNT_HEADER_BYTES + i * TABLE_RECORD_BYTES, 0); });
  return out;
}

/** The PostScript name of a single font, or `null` when it carries none or its `name` table cannot be read. */
export function postScriptNameOf(bytes: ArrayBuffer): string | null {
  const name = tableOf(bytes, 'name');
  return name && postScriptNameIn(name);
}

/**
 * The PostScript name (nameID 6) in a `name` table, or `null` when it carries none: the first such record that lies
 * inside the table and is not empty.
 */
function postScriptNameIn(table: DataView): string | null {
  for (const r of nameRecords(table)) {
    if (r.id !== 6) continue;
    const name = decodeName(table, r);
    if (name) return name;
  }
  return null;
}

/** The tables of one font that name it and its instances. Members that share a table's bytes share its view. */
interface NamingTables { readonly name: DataView | null; readonly fvar: DataView | null }

/**
 * The name and {@link NamingTables} of each member of a collection, reading a directory or `name` table that several
 * members share once. A member whose directory or table runs past the end of the file reads as having none, which
 * leaves the rest selectable. Throws once the members' directories and `name` tables, laid over one another, list more
 * records than the file has bytes: the same bytes read once per member would otherwise cost the square of the file's
 * size.
 */
function createMemberReader(view: DataView): (dirOffset: number) => { name: string | null; tables: NamingTables } {
  let left = view.byteLength;
  const spend = (records: number): void => {
    left -= records;
    if (left < 0) {
      throw new Error('font collection is damaged: its members\' directories and name tables list more records than '
        + 'the file holds');
    }
  };
  const byDir = new Map<number, { name: string | null; tables: NamingTables }>();
  const views = new Map<string, DataView>();
  const nameByTable = new Map<DataView, string | null>();
  const tableIn = (records: readonly TableRecord[], tag: string): DataView | null => {
    const r = records.find((t) => t.tag === tag);
    if (!r || r.offset + r.length > view.byteLength) return null;
    const key = `${r.offset}:${r.length}`;
    if (!views.has(key)) views.set(key, new DataView(view.buffer, r.offset, r.length));
    return views.get(key)!;
  };
  return (dirOffset) => {
    const held = byDir.get(dirOffset);
    if (held) return held;
    let records: TableRecord[] = [];
    try {
      records = readTableDirectory(view, dirOffset);
    } catch { /* a member that cannot be read leaves the rest selectable */ }
    spend(records.length);
    const tables = { name: tableIn(records, 'name'), fvar: tableIn(records, 'fvar') };
    if (tables.name && !nameByTable.has(tables.name)) {
      spend(nameRecordCount(tables.name));
      nameByTable.set(tables.name, postScriptNameIn(tables.name));
    }
    const member = { name: tables.name && nameByTable.get(tables.name)!, tables };
    byDir.set(dirOffset, member);
    return member;
  };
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
  for (const r of records) {
    if (r.offset + r.length > source.byteLength) {
      throw new Error(`font collection is truncated: table "${r.tag}" runs past the end of the file`);
    }
  }
  checkDistinctTables(records);
  const tables = new Map(records.map(({ tag, offset, length }) => [tag, new Uint8Array(source, offset, length)]));
  return writeSfnt(tables, view.getUint32(dirOffset));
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

/** One font of a file: its PostScript name, the tables that name its instances, and its bytes, cut out when asked for. */
export interface FontMember { name: string | null; tables: NamingTables; bytes: () => ArrayBuffer }

function memberOf(font: ArrayBuffer): FontMember {
  return {
    name: postScriptNameOf(font),
    tables: { name: tableOf(font, 'name'), fvar: tableOf(font, 'fvar') },
    bytes: () => font,
  };
}

/** Every font of a file, in file order: a container's members, or the `single` font it is. In-package only. */
export function fontMembers(file: ArrayBuffer): { single: boolean; members: readonly FontMember[] } {
  const members = membersOf(file);
  return members ? { single: false, members } : { single: true, members: [memberOf(file)] };
}

/** The fonts a container holds, or `null` when `bytes` is a single font. */
function membersOf(bytes: ArrayBuffer): FontMember[] | null {
  if (isDataForkFont(bytes)) {
    const fonts = sfntResources(bytes);
    if (fonts.length === 0) throw new Error('Datafork TrueType (.dfont) holds no sfnt resource.');
    return fonts.map(memberOf);
  }
  if (!isFontCollection(bytes)) return null;

  const view = new DataView(bytes);
  if (bytes.byteLength < 12) throw new Error('font collection is truncated: its header runs past the end of the file');
  const numFonts = view.getUint32(8);
  if (numFonts === 0) throw new Error('font collection contains no fonts');
  if (12 + numFonts * 4 > bytes.byteLength) {
    throw new Error('font collection is truncated: its member offsets run past the end of the file');
  }

  const members: FontMember[] = [];
  const read = createMemberReader(view);
  for (let i = 0; i < numFonts; i++) {
    const dirOffset = view.getUint32(12 + i * 4);
    members.push({ ...read(dirOffset), bytes: () => extractFont(bytes, view, dirOffset) });
  }
  return members;
}
