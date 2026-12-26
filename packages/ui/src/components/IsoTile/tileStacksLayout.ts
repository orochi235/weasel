import { repeatKeys } from '../../repeatKeys';
import type { TileItem } from './IsoTile';

/** The sizes a stack chart is drawn at, in SVG units. */
export interface TileStacksSizes {
  pitch: number;
  tileWidth: number;
  tileHeight: number;
  depth: number;
  /** Room left past the last column for the trailing label; 0 when there is none. */
  trailingWidth: number;
  /** The height of the row of column numbers under the axis. Default 13, a row of the default 10px font. */
  axis?: number;
}

/** Column numbers to label: the first and every fifth, within the span. */
export const defaultTicksFor = (span: number): number[] =>
  [1, ...Array.from({ length: Math.floor(span / 5) }, (_, i) => (i + 1) * 5)].filter((t) => t <= span);

/** The column numbers labeled under an axis of `span` columns: those of `given` on the axis, each once in the order
 *  first given, else the default ones. */
export const ticksFor = (span: number, given?: readonly number[]): readonly number[] =>
  given ? [...new Set(given.filter((t) => t >= 1 && t <= span))] : defaultTicksFor(span);

/** Where every tile, empty patch and label of a stack chart goes, and the chart's size. Columns are numbered from 1,
 *  a tile's `level` counts up its stack from 0, and its `key` is its React key. */
export function stacksLayoutFor(columns: readonly (readonly TileItem[])[], span: number, sz: TileStacksSizes) {
  const { pitch, tileWidth, tileHeight, depth } = sz;
  const tallest = Math.max(1, ...columns.map((c) => c.length));
  const base = depth + tallest * tileHeight + 2;
  const colX = (column: number) => (column - 1) * pitch;
  // A column's room: the pitch, or the tile and its receding side where they reach past it.
  const rightOf = (column: number) => (column === 0 ? 0 : colX(column) + Math.max(pitch, tileWidth + depth));
  const trailingX = rightOf(columns.length) + 6;
  const tiles = columns.flatMap((col, i) => {
    const keys = repeatKeys(col, (item) => item.key);
    return col.map((item, k) => ({ item, key: `${i + 1}-${keys[k]}`, column: i + 1, level: k, x: colX(i + 1), y: base - (k + 1) * tileHeight }));
  });
  const empties = columns.flatMap((col, i) => (col.length ? [] : [{ column: i + 1, x: colX(i + 1) }]));
  return {
    tiles,
    empties,
    base,
    axisEnd: span * pitch,
    trailingX,
    tickX: (column: number) => colX(column) + tileWidth / 2,
    // At least a column wide with none on the axis: a zero-width view box draws nothing and has no height.
    width: Math.max(rightOf(Math.max(1, span)), sz.trailingWidth ? trailingX + sz.trailingWidth : 0),
    height: base + (sz.axis ?? 13),
  };
}
