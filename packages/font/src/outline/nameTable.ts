/** Reading a font's `name` table straight from its bytes, record by record. */

/** One record of a `name` table whose string lies inside the table. */
export interface NameRecord {
  readonly id: number;
  readonly platform: number;
  readonly encoding: number;
  readonly language: number;
  /** Where the string starts in the table, and its length in bytes. */
  readonly at: number;
  readonly length: number;
}

const HEADER_BYTES = 6;
const RECORD_BYTES = 12;

/** How many records {@link nameRecords} reads of `table`. */
export function nameRecordCount(table: DataView): number {
  if (table.byteLength < HEADER_BYTES) return 0;
  return Math.min(table.getUint16(2), Math.floor((table.byteLength - HEADER_BYTES) / RECORD_BYTES));
}

/** Where a `name` table's metadata ends: its records, and in format 1 the language tag records after them. */
function metadataEnd(table: DataView): number {
  const end = HEADER_BYTES + nameRecordCount(table) * RECORD_BYTES;
  if (table.getUint16(0) !== 1 || end + 2 > table.byteLength) return end;
  return end + 2 + table.getUint16(end) * 4;
}

/** Whether `[at, at + length)` lies in the table's string storage: past its metadata, and inside the table. */
const inStorage = (table: DataView, at: number, length: number): boolean =>
  at >= metadataEnd(table) && at + length <= table.byteLength;

/** The records of a `name` table, in file order, leaving out damaged ones: a string that lies outside the table's
 *  string storage (over its records, or past its end), or a UTF-16 one cut mid-unit. */
export function nameRecords(table: DataView): NameRecord[] {
  const out: NameRecord[] = [];
  for (let i = 0; i < nameRecordCount(table); i++) {
    const rec = HEADER_BYTES + i * RECORD_BYTES;
    const length = table.getUint16(rec + 8);
    const at = table.getUint16(4) + table.getUint16(rec + 10);
    const platform = table.getUint16(rec);
    if (!inStorage(table, at, length) || (isWide({ platform }) && length % 2 !== 0)) continue;
    out.push({
      id: table.getUint16(rec + 6),
      platform,
      encoding: table.getUint16(rec + 2),
      language: table.getUint16(rec + 4),
      at,
      length,
    });
  }
  return out;
}

/**
 * The language tags of a format 1 `name` table (BCP 47, "en-US"), which language IDs from 0x8000 on index; empty for a
 * format 0 table. A tag whose string lies outside the string storage reads as the empty string.
 */
export function languageTags(table: DataView): string[] {
  if (table.byteLength < HEADER_BYTES || table.getUint16(0) !== 1) return [];
  const at = HEADER_BYTES + nameRecordCount(table) * RECORD_BYTES;
  if (at + 2 > table.byteLength) return [];
  const count = Math.min(table.getUint16(at), Math.floor((table.byteLength - at - 2) / 4));
  return Array.from({ length: count }, (_, i) => {
    const length = table.getUint16(at + 2 + i * 4);
    const start = table.getUint16(4) + table.getUint16(at + 4 + i * 4);
    if (!inStorage(table, start, length) || length % 2 !== 0) return '';
    return decodeName(table, { id: 0, platform: 0, encoding: 0, language: 0, at: start, length });
  });
}

/** Whether a record's string is UTF-16BE, as Unicode and Windows ones are. */
export const isWide = (r: Pick<NameRecord, 'platform'>): boolean => r.platform === 0 || r.platform === 3;

/** The text decoders for the Macintosh encodings a decoder exists for, by encoding ID. */
const MACINTOSH_ENCODINGS: Readonly<Record<number, string>> = {
  0: 'macintosh', 1: 'shift_jis', 2: 'big5', 3: 'euc-kr', 7: 'x-mac-cyrillic', 25: 'gbk',
};

/**
 * A record's string, NULs left out: UTF-16BE for Unicode and Windows records, a Macintosh one by its encoding, and any
 * other a character a byte. A Macintosh string in an encoding no decoder here reads is empty unless it is ASCII, which
 * every Macintosh encoding but Symbol shares.
 */
export function decodeName(table: DataView, r: NameRecord): string {
  if (r.platform === 1) {
    const bytes = new Uint8Array(table.buffer, table.byteOffset + r.at, r.length);
    const label = MACINTOSH_ENCODINGS[r.encoding];
    const decoder = label === undefined ? null : textDecoder(label);
    if (decoder) return decoder.decode(bytes).replaceAll('\0', '');
    return r.encoding !== 32 && bytes.every((b) => b < 0x80) ? String.fromCharCode(...bytes).replaceAll('\0', '') : '';
  }
  const wide = isWide(r);
  let out = '';
  for (let b = 0; b < r.length; b += wide ? 2 : 1) {
    const code = wide ? table.getUint16(r.at + b) : table.getUint8(r.at + b);
    if (code !== 0) out += String.fromCharCode(code);
  }
  return out;
}

/** The part of `TextDecoder` read here, typed by its methods: this module is DOM-free. */
type Decoder = { decode(bytes: Uint8Array): string };

/** A decoder for `label`, or `null` where the runtime has none. */
function textDecoder(label: string): Decoder | null {
  const Ctor = (globalThis as { TextDecoder?: new (label: string) => Decoder }).TextDecoder;
  try {
    return Ctor ? new Ctor(label) : null;
  } catch {
    return null;
  }
}
