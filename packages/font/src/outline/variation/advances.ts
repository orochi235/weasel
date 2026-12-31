/** How far an instance's glyphs move the pen: `hmtx` with `HVAR`'s deltas, or the ones `gvar` keeps on phantom points. */

import { tableOf } from '../container/sfnt';
import type { GlyfInstance } from './glyfInstance';
import { inRange } from './inRange';
import { itemVariationStore } from './itemVariationStore';

/** A glyph's advance and left side bearing (`hmtx`), or advance height and top side bearing (`vmtx`). */
export interface LongMetric { advance: number; bearing: number }

/** Each glyph's metric from `hmtx` or `vmtx`, whose header (`hhea` or `vhea`) counts the full ones; `null` for a glyph
 *  the table does not reach, and in place of the reader for a font without the pair. */
export function longMetrics(
  sfnt: ArrayBuffer, tag: 'hmtx' | 'vmtx', headerTag: 'hhea' | 'vhea',
): ((gid: number) => LongMetric | null) | null {
  const table = tableOf(sfnt, tag);
  const header = tableOf(sfnt, headerTag);
  if (!table || !header || header.byteLength < 36) return null;
  const full = header.getUint16(34);
  return (gid) => inRange(() => (gid < full
    ? { advance: table.getUint16(gid * 4), bearing: table.getInt16(gid * 4 + 2) }
    : { advance: table.getUint16((full - 1) * 4), bearing: table.getInt16(full * 4 + (gid - full) * 2) }));
}

/** Metric deltas from a font's advance and optional leading side bearing maps. */
export function variationMetrics(sfnt: ArrayBuffer, tag: 'HVAR' | 'VVAR', coords: readonly number[]) {
  const table = tableOf(sfnt, tag);
  return table && inRange(() => {
    if (table.getUint16(0) !== 1) return null;
    const deltaOf = itemVariationStore(table, table.getUint32(4), coords);
    if (!deltaOf) return null;
    if (table.byteLength < 12) return null;
    const lookup = (map: number) => inRange(() => {
      const indexes = map === 0 ? null : deltaSetMap(table, map);
      return (gid: number) => {
        const [outer, inner] = indexes?.(gid) ?? [0, gid];
        return deltaOf(outer, inner);
      };
    });
    const advance = lookup(table.getUint32(8));
    const bearingMap = table.byteLength >= 16 ? table.getUint32(12) : 0;
    return { advance, bearing: bearingMap === 0 ? null : lookup(bearingMap) };
  });
}

/** The delta set the DeltaSetIndexMap at `at` gives `index`, its last entry standing for every index past it. */
export function deltaSetIndexes(table: DataView, at: number, index: number): [outer: number, inner: number] {
  return deltaSetMap(table, at)(index);
}

function deltaSetMap(table: DataView, at: number): (index: number) => [outer: number, inner: number] {
  const version = table.getUint8(at);
  const format = table.getUint8(at + 1);
  if (version > 1 || format & 0xc0) throw new RangeError('unknown delta-set map format');
  const [count, data] = version === 0 ? [table.getUint16(at + 2), at + 4] : [table.getUint32(at + 2), at + 6];
  const size = ((format >> 4) & 3) + 1;
  if (data + count * size > table.byteLength) throw new RangeError('a delta-set map runs past its table');
  if (count === 0) return (index) => [0, index];
  const inner = 2 ** ((format & 15) + 1);
  return (index) => {
    const entryAt = data + Math.min(index, count - 1) * size;
    let entry = 0;
    for (let i = 0; i < size; i++) entry = entry * 256 + table.getUint8(entryAt + i);
    return [Math.floor(entry / inner), entry % inner];
  };
}

/**
 * Each glyph's advance at normalized `coords`, in whole font units: from `HVAR`, else from the phantom points of the
 * font's `glyf` outlines, else as stored. `null` for a glyph `hmtx` does not reach.
 */
export function instanceAdvances(
  sfnt: ArrayBuffer, coords: readonly number[], glyf: GlyfInstance | null,
): (gid: number) => number | null {
  const stored = longMetrics(sfnt, 'hmtx', 'hhea');
  const delta = variationMetrics(sfnt, 'HVAR', coords)?.advance ?? glyf?.advanceDelta ?? (() => 0);
  return (gid) => {
    const metric = stored?.(gid);
    return metric ? Math.min(0xffff, Math.max(0, metric.advance + Math.round(delta(gid)))) : null;
  };
}
