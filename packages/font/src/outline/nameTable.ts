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

/** The records of a `name` table, in file order, leaving out damaged ones: a string that runs past the table's end, or
 *  a UTF-16 one cut mid-unit. */
export function nameRecords(table: DataView): NameRecord[] {
  const out: NameRecord[] = [];
  for (let i = 0; i < nameRecordCount(table); i++) {
    const rec = HEADER_BYTES + i * RECORD_BYTES;
    const length = table.getUint16(rec + 8);
    const at = table.getUint16(4) + table.getUint16(rec + 10);
    const platform = table.getUint16(rec);
    if (at + length > table.byteLength || (isWide({ platform }) && length % 2 !== 0)) continue;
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

/** Whether a record's string is UTF-16BE, as Unicode and Windows ones are. */
export const isWide = (r: Pick<NameRecord, 'platform'>): boolean => r.platform === 0 || r.platform === 3;

/** A record's string: UTF-16BE, or a character a byte, which is right for ASCII alone. */
export function decodeName(table: DataView, r: NameRecord): string {
  const wide = isWide(r);
  let out = '';
  for (let b = 0; b < r.length; b += wide ? 2 : 1) {
    const code = wide ? table.getUint16(r.at + b) : table.getUint8(r.at + b);
    if (code !== 0) out += String.fromCharCode(code);
  }
  return out;
}
