/** A legend laid out in columns, as many as keep every row inside the height it has. */

/** How a legend's entries fill the room it has: columns `column` wide and rows `row` tall, `gap` apart. */
export interface LegendGrid {
  columns: number;
  rows: number;
  column: number;
  row: number;
  gap: number;
  /** Across every column, and down the longest. */
  width: number;
  height: number;
}

/** The grid for `count` entries, each `column` wide and `row` tall, `gap` apart, in a space `height` tall: the fewest
 *  columns that keep every row inside it, the entries shared evenly among them. A height too short for one row still
 *  takes one row a column. */
export function legendGridFor(count: number, column: number, row: number, gap: number, height: number): LegendGrid {
  if (count <= 0) return { columns: 0, rows: 0, column, row, gap, width: 0, height: 0 };
  const fit = Math.floor((height + gap) / (row + gap));
  // A height that is not a finite number of rows, unbounded or unknown, keeps one column.
  const columns = Math.ceil(count / (Number.isFinite(fit) ? Math.min(count, Math.max(1, fit)) : count));
  const rows = Math.ceil(count / columns);
  return { columns, rows, column, row, gap, width: columns * column + (columns - 1) * gap, height: rows * row + (rows - 1) * gap };
}

/** Where entry `k` sits in `grid`, from its top left, filling each column top to bottom. */
export const legendCellAt = (grid: LegendGrid, k: number): { x: number; y: number } => ({
  x: Math.floor(k / grid.rows) * (grid.column + grid.gap),
  y: (k % grid.rows) * (grid.row + grid.gap),
});
