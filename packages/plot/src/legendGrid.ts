/** A legend laid out in columns, inside its share of a chart's width and the height it has. */
import { maxOf } from '@weasel-js/geom';
import { CHART_PAD } from './chartTitle';

/** How a legend's entries fill the room it has: columns `column` wide and rows `row` tall, `gap` apart, all already
 *  drawn at `scale`, which its text, swatches, and gaps take too. */
export interface LegendGrid {
  count: number;
  columns: number;
  rows: number;
  column: number;
  row: number;
  gap: number;
  /** 1 at full size; less where the legend shrank to fit. */
  scale: number;
  /** Across every column, and down the longest. */
  width: number;
  height: number;
}

/** One legend entry's cell at full size, from every entry's measured text (line breaks and all) beside a swatch
 *  `swatch` across and `gap` off it: as wide as the widest, as tall as the tallest or the swatch. Nothing for no entries. */
export function legendEntryFor(sizes: readonly { width: number; height: number }[], swatch: number, gap: number): { column: number; row: number } {
  if (sizes.length === 0) return { column: 0, row: 0 };
  return { column: swatch + gap + maxOf(sizes, (s) => s.width), row: Math.max(swatch, maxOf(sizes, (s) => s.height)) };
}

/** The most a legend standing `gap` off its chart may take across a chart `width` wide: a third, with that gap. */
export const legendShare = (width: number, gap: number): number => Math.max(0, (width - 2 * CHART_PAD) / 3 - gap);

const unboundedIfUnknown = (n: number): number => (Number.isNaN(n) ? Infinity : n);

/** The grid for `count` entries, each `column` wide and `row` tall, `gap` apart, in a space `width` by `height`: the
 *  fewest columns that fit it, the entries shared evenly among them. Where no number of columns does, the one that
 *  fits at the largest scale. No columns for no entries, or no room at all. */
export function legendGridFor(count: number, entry: { column: number; row: number; gap: number }, room: { width: number; height: number }): LegendGrid {
  const width = unboundedIfUnknown(room.width);
  const height = unboundedIfUnknown(room.height);
  let columns = 0;
  let scale = 0;
  const across = (n: number) => n * entry.column + (n - 1) * entry.gap;
  const down = (n: number) => n * entry.row + (n - 1) * entry.gap;
  for (let n = 1; n <= count && scale < 1; n++) {
    const fit = Math.min(1, width / across(n), height / down(Math.ceil(count / n)));
    if (fit > scale) { columns = n; scale = fit; }
  }
  const rows = columns === 0 ? 0 : Math.ceil(count / columns);
  return {
    count, columns, rows, scale, column: entry.column * scale, row: entry.row * scale, gap: entry.gap * scale,
    width: columns === 0 ? 0 : across(columns) * scale, height: rows === 0 ? 0 : down(rows) * scale,
  };
}

/** Where entry `k` sits in `grid`, from its top left, filling each column top to bottom. */
export function legendCellAt(grid: LegendGrid, k: number): { x: number; y: number } {
  const short = Math.floor(grid.count / grid.columns);
  const tallEntries = (grid.count % grid.columns) * (short + 1);
  const stride = k < tallEntries ? short + 1 : short;
  const index = k < tallEntries ? k : k - tallEntries;
  const column = Math.floor(index / stride) + (k < tallEntries ? 0 : grid.count % grid.columns);
  return { x: column * (grid.column + grid.gap), y: (index % stride) * (grid.row + grid.gap) };
}
