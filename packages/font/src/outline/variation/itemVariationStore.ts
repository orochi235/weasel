/**
 * An item variation store read at one instance: the deltas `GDEF` (for GPOS), `HVAR`, `VVAR` and `MVAR` keep for the
 * values of other tables.
 */

import { tableOf } from '../container/sfnt';
import { axisScalar } from './coordinates';
import { inRange } from './inRange';

/** The change an instance makes to the value under a delta set's two indexes, unrounded; 0 for one the store lacks or
 *  cannot be read. */
export type DeltaOf = (outer: number, inner: number) => number;

/** The store at `at` in `table`, at normalized `coords`; `null` when it cannot be read or states another number of axes. */
export function itemVariationStore(
  table: DataView, at: number, coords: readonly number[], strictRows = false,
): DeltaOf | null {
  return inRange(() => {
    if (at === 0 || table.getUint16(at) !== 1) return null;
    const scalars = regionScalars(table, at + table.getUint32(at + 2), coords);
    if (!scalars) return null;
    const dataCount = table.getUint16(at + 6);
    const memo = new Map<number, number>();
    // An honest store's rows share no bytes, so its rows hold no more deltas than the table has bytes.
    let left = table.byteLength;
    return (outer, inner) => {
      if (outer >= dataCount) return 0;
      const key = outer * 0x10000 + inner;
      const known = memo.get(key);
      if (known !== undefined) return known;
      const readRow = () => {
        const data = at + table.getUint32(at + 8 + outer * 4);
        const columns = table.getUint16(data + 4);
        if (inner >= table.getUint16(data) || columns === 0 || columns > left) return 0;
        left -= columns;
        return rowDelta(table, data, inner, scalars);
      };
      const delta = (strictRows ? readRow() : inRange(readRow)) ?? 0;
      memo.set(key, delta);
      return delta;
    };
  });
}

/**
 * The store at `at` in `table` read for its regions alone, as a CFF2 charstring's `blend` reads them: for each
 * ItemVariationData, how much of each region it names applies at normalized `coords` (all zeros when `undefined`),
 * `null` past the last. A different axis count uses zero scalars. A truncated store cannot be read.
 */
export function dataRegionScalars(
  table: DataView, at: number, coords: readonly number[] | undefined,
): ((outer: number) => number[] | null) | null {
  const layout = readDataRegionLayout(table, at);
  if (!layout) return null;
  const { list, axisCount, dataOffsets } = layout;
  const scalars = regionScalars(table, list, coords ?? new Array<number>(axisCount).fill(0)) ?? [];
  return (outer) => {
    const data = dataOffsets[outer];
    if (data === undefined) return null;
    return Array.from({ length: table.getUint16(data + 4) }, (_, c) => scalars[table.getUint16(data + 6 + c * 2)] ?? 0);
  };
}

/** The regions and data arrays a CFF2 blend can read, bounded by its store. */
export function readDataRegionLayout(table: DataView, at: number) {
  return inRange(() => {
    if (table.getUint16(at) !== 1) return null;
    const list = at + table.getUint32(at + 2);
    const axisCount = table.getUint16(list);
    const regionCount = table.getUint16(list + 2);
    if (list + 4 + axisCount * regionCount * 6 > table.byteLength) return null;
    const dataCount = table.getUint16(at + 6);
    const end = at + 8 + dataCount * 4;
    if (end > table.byteLength || list < end) return null;
    const dataOffsets: number[] = [];
    for (let outer = 0; outer < dataCount; outer++) {
      const data = at + table.getUint32(at + 8 + outer * 4);
      if (data < end || data + 6 > table.byteLength) return null;
      const rows = table.getUint16(data);
      const wordField = table.getUint16(data + 2);
      const words = wordField & 0x7fff;
      const columns = table.getUint16(data + 4);
      const rowSize = (columns + words) * (wordField & 0x8000 ? 2 : 1);
      if (words > columns || data + 6 + columns * 2 + rows * rowSize > table.byteLength) return null;
      dataOffsets.push(data);
    }
    return { list, axisCount, dataOffsets };
  });
}

/** How much of each variation region applies at `coords`. */
function regionScalars(table: DataView, at: number, coords: readonly number[]): number[] | null {
  const axisCount = table.getUint16(at);
  const regionCount = table.getUint16(at + 2);
  if (axisCount !== coords.length || at + 4 + regionCount * axisCount * 6 > table.byteLength) return null;
  return Array.from({ length: regionCount }, (_, region) => {
    let scalar = 1;
    for (let a = 0; a < axisCount && scalar !== 0; a++) {
      const axis = at + 4 + (region * axisCount + a) * 6;
      const f2dot14 = (i: number) => table.getInt16(axis + i * 2) / 16384;
      scalar *= axisScalar(coords[a]!, f2dot14(0), f2dot14(1), f2dot14(2));
    }
    return scalar;
  });
}

/** Row `inner` of the ItemVariationData at `data`, each delta scaled by its region. */
function rowDelta(table: DataView, data: number, inner: number, scalars: readonly number[]): number {
  const columns = table.getUint16(data + 4);
  const wordField = table.getUint16(data + 2);
  const words = wordField & 0x7fff;
  if (words > columns) throw new RangeError('variation row has more wide deltas than columns');
  const [wide, narrow] = wordField & 0x8000 ? [4, 2] : [2, 1];
  let at = data + 6 + columns * 2 + inner * (words * wide + (columns - words) * narrow);
  let delta = 0;
  for (let c = 0; c < columns; c++) {
    const size = c < words ? wide : narrow;
    const value = size === 4 ? table.getInt32(at) : size === 2 ? table.getInt16(at) : table.getInt8(at);
    delta += value * (scalars[table.getUint16(data + 6 + c * 2)] ?? 0);
    at += size;
  }
  return delta;
}

/** The store GPOS and GDEF values vary through, or `null` in a font whose `GDEF` holds none. */
export function gdefVariationStore(sfnt: ArrayBuffer, coords: readonly number[]): DeltaOf | null {
  const gdef = tableOf(sfnt, 'GDEF');
  return gdef && inRange(() => (gdef.getUint32(0) >= 0x00010003 ? itemVariationStore(gdef, gdef.getUint32(14), coords) : null));
}
