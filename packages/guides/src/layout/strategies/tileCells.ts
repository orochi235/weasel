import type { ContainerBounds, LayoutChild } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import type { TileGridOverflow } from './tileGrid';

/** Where a drop target sits in a tile grid. */
export interface TileMeta {
  col: number;
  row: number;
  cellRect: Rect;
}

/** A tile grid's options, resolved once: how its cells are laid out and numbered. */
export interface TileShape<TPose> {
  cols: number;
  rows: number;
  gap: number;
  byColumn: boolean;
  overflow: TileGridOverflow;
  /** Cells per line in fill order. */
  perLine: number;
  /** The declared line count. */
  minLines: number;
  centerOf(pose: TPose): { x: number; y: number };
}

/** The cells of a tile grid laid over one container. */
export interface TileGrid<TPose> {
  rectAt(index: number): Rect;
  /** The cell index `pose` sits in, overflow cells past the container
   *  included, or `null` in a gap or off the grid. */
  indexOf(pose: TPose): number | null;
  /** The cells a drop may land in, or an arrival be placed in, with the grid's
   *  children in it: the declared grid when it refuses overflow, and otherwise
   *  every whole line the children reach. */
  cells: number;
  /** Whether its cells sit at one place along an axis, the container being collapsed to nothing on it: then several
   *  cells hold the same point, and `indexOf` answers the first. */
  collapsed: boolean;
  /** The container bounds that hold `lineCount` lines at this pitch. */
  boundsFor(lineCount: number): ContainerBounds;
  /** The cells among the first `slots` within 64 lines of `at` on each axis — every one of them in a grid no
   *  bigger than that — in index order, so a huge declared grid is never listed whole. */
  cellsAround(at: { x: number; y: number }, slots: number): number[];
}

/** Lines either side of a point, on each axis, that a grid too big to list whole offers around it. */
const CELL_REACH = 64;

/** The line, fractional, that `v` sits at on an axis of lines every `pitch` from `start`: 0 when every line is at
 *  `start`, which also keeps a zero pitch from making it `NaN`. */
const lineNear = (v: number, start: number, pitch: number): number => (pitch === 0 ? 0 : (v - start) / pitch);

/** The lines `[lo, hi)` of `count` that one axis offers around line `at`: every one when there are few enough. */
function windowOf(count: number, at: number): [number, number] {
  if (count <= 2 * CELL_REACH + 1) return [0, count];
  const mid = Math.min(Math.max(Math.round(at), CELL_REACH), count - CELL_REACH - 1);
  return [mid - CELL_REACH, mid + CELL_REACH + 1];
}

/** How many lines `n` children fill, never fewer than declared. */
export function linesFor(shape: TileShape<unknown>, n: number): number {
  return Math.max(shape.minLines, Math.ceil(n / shape.perLine));
}

/** The cells a grid offers `n` children: the declared grid when it refuses overflow, and otherwise every whole line
 *  they reach, so a child past the declared grid may take any cell of the line it starts. */
export function cellCountFor(shape: TileShape<unknown>, n: number): number {
  return shape.overflow === 'reject' ? shape.cols * shape.rows : linesFor(shape, n) * shape.perLine;
}

/** The gap between `n` cells across `length`: `gap`, or less where those gaps alone would overrun `length`, so a cell never goes below zero size. */
function gapWithin(gap: number, length: number, n: number): number {
  return n > 1 ? Math.min(gap, Math.max(0, length) / (n - 1)) : gap;
}

/** The line of cells `size` wide every `pitch` from `start` that `v` falls in, or null before the first or in a
 *  gap. Read against `start + k * pitch`, the edges `rectAt` places, so a cell's own corner falls in it however
 *  the division rounds; a cell squeezed to zero size holds the point it sits on. */
function lineAt(v: number, start: number, size: number, pitch: number): number | null {
  // Every line sits at `start`, so dividing by the pitch would read even a cell's own corner as in none.
  if (pitch === 0) return (size > 0 ? v >= start && v < start + size : v === start) ? 0 : null;
  let k = Math.floor((v - start) / pitch);
  if (start + k * pitch > v) k--;
  else if (start + (k + 1) * pitch <= v) k++;
  if (!(k >= 0)) return null;
  const offset = v - (start + k * pitch);
  return (size > 0 ? offset < size : offset <= 0) ? k : null;
}

/** The grid over `bounds` while it holds `n` children: its cell pitch, and
 *  how many cells it offers before running past the container. A growing
 *  grid spreads its lines over the container, which it keeps sized to fit
 *  them — the lines `sized` children fill, when the container has not grown
 *  for all `n` yet; the others always lay the declared grid over it. */
export function tileGridOf<TPose>(
  shape: TileShape<TPose>, bounds: ContainerBounds, n: number, sized = n,
): TileGrid<TPose> {
  const { cols, rows, gap, byColumn, overflow, perLine, minLines } = shape;
  const lines = overflow === 'grow' ? linesFor(shape, sized) : minLines;
  const c = byColumn ? lines : cols;
  const r = byColumn ? rows : lines;
  const gx = gapWithin(gap, bounds.width, c);
  const gy = gapWithin(gap, bounds.height, r);
  const cw = (bounds.width - gx * (c - 1)) / c;
  const ch = (bounds.height - gy * (r - 1)) / r;

  return {
    rectAt(index) {
      const along = index % perLine;
      const line = Math.floor(index / perLine);
      const col = byColumn ? line : along;
      const row = byColumn ? along : line;
      return { x: bounds.x + col * (cw + gx), y: bounds.y + row * (ch + gy), width: cw, height: ch };
    },
    indexOf(pose) {
      const p = shape.centerOf(pose);
      const col = lineAt(p.x, bounds.x, cw, cw + gx);
      const row = lineAt(p.y, bounds.y, ch, ch + gy);
      if (col === null || row === null) return null;
      if (byColumn ? row >= rows : col >= cols) return null;
      return byColumn ? col * rows + row : row * cols + col;
    },
    cells: cellCountFor(shape, n),
    collapsed: cw + gx === 0 || ch + gy === 0,
    boundsFor(lineCount) {
      return byColumn
        ? { ...bounds, width: lineCount * cw + gx * (lineCount - 1) }
        : { ...bounds, height: lineCount * ch + gy * (lineCount - 1) };
    },
    cellsAround(at, slots) {
      const lines = Math.ceil(slots / perLine);
      const [c0, c1] = windowOf(byColumn ? lines : perLine, lineNear(at.x, bounds.x, cw + gx));
      const [r0, r1] = windowOf(byColumn ? perLine : lines, lineNear(at.y, bounds.y, ch + gy));
      const out: number[] = [];
      // Counted from 0, since `i++` from an index past a safe integer never moves.
      for (let dr = 0; dr < r1 - r0; dr++) {
        for (let dc = 0; dc < c1 - c0; dc++) {
          const i = byColumn ? (c0 + dc) * perLine + r0 + dr : (r0 + dr) * perLine + c0 + dc;
          if (i < slots) out.push(i);
        }
      }
      return byColumn ? out.sort((a, b) => a - b) : out;
    },
  };
}

/** The drop-target meta of cell `index`. */
export function tileMetaOf(shape: TileShape<unknown>, index: number, cellRect: Rect): TileMeta {
  const along = index % shape.perLine;
  const line = Math.floor(index / shape.perLine);
  return shape.byColumn
    ? { col: line, row: along, cellRect }
    : { col: along, row: line, cellRect };
}

/** The cell index a drop target's meta names. */
export function tileIndexOf(shape: TileShape<unknown>, m: TileMeta): number {
  return shape.byColumn ? m.col * shape.rows + m.row : m.row * shape.cols + m.col;
}

/**
 * Every child a cell of `into`, in the order of the cells they sit in on
 * `from`, so a reflow compacts the survivors rather than re-sorting them —
 * an earlier swap among them has to outlive a sibling leaving the grid.
 * Children sitting in no cell (a gap, or off the grid) sort last; ties break
 * by id so an arrangement with no cells yet is still deterministic. Past
 * the declared grid they run on at the same pitch.
 */
export function packTiles<TPose>(
  from: TileGrid<TPose>,
  into: TileGrid<TPose>,
  children: ReadonlyArray<LayoutChild<TPose>>,
  cellToPose: (cell: Rect, dragged: TPose) => TPose,
): Map<string, TPose> {
  const ordered = byCell(from, children);
  const out = new Map<string, TPose>();
  for (let i = 0; i < ordered.length; i++) {
    out.set(ordered[i].c.id, cellToPose(into.rectAt(i), ordered[i].c.pose));
  }
  return out;
}

/**
 * Every child a cell of `into`: the one it sits in on `from` while that is one
 * of the grid's cells and nobody earlier in cell order holds it, then a free
 * cell at the same place as that one (a collapsed grid stacks several), and
 * otherwise the first free one, so gaps a drop or an arrival left stay open.
 * `from` is the grid the children were last arranged on, which differs from
 * `into` once the container is resized.
 */
export function settleTiles<TPose>(
  from: TileGrid<TPose>,
  into: TileGrid<TPose>,
  children: ReadonlyArray<LayoutChild<TPose>>,
  cellToPose: (cell: Rect, dragged: TPose) => TPose,
): Map<string, TPose> {
  const taken = new Set<number>();
  // Each kept with its place in cell order, which is the order strays take the free cells in.
  const strays: [number, LayoutChild<TPose>][] = [];
  const stacked: [number, LayoutChild<TPose>, number][] = [];
  const out = new Map<string, TPose>();
  byCell(from, children).forEach(({ c, cell }, rank) => {
    if (cell === null || cell >= into.cells) strays.push([rank, c]);
    else if (!taken.has(cell)) {
      taken.add(cell);
      out.set(c.id, cellToPose(into.rectAt(cell), c.pose));
    } else if (into.collapsed) stacked.push([rank, c, cell]);
    else strays.push([rank, c]);
  });
  for (const [rank, c, cell] of stacked) {
    const own = into.rectAt(cell);
    const twin = nearestFreeCell(into, into.cells, taken, { x: own.x + own.width / 2, y: own.y + own.height / 2 });
    const r = twin < 0 ? null : into.rectAt(twin);
    if (r === null || r.x !== own.x || r.y !== own.y) {
      strays.push([rank, c]);
      continue;
    }
    taken.add(twin);
    out.set(c.id, cellToPose(r, c.pose));
  }
  strays.sort((a, b) => a[0] - b[0]);
  let next = 0;
  for (const [, c] of strays) {
    while (taken.has(next)) next++;
    taken.add(next);
    out.set(c.id, cellToPose(into.rectAt(next), c.pose));
  }
  return out;
}

/** `children` in the order of the cells they sit in on `grid`, those in none last, ties by id. */
function byCell<TPose>(
  grid: TileGrid<TPose>,
  children: ReadonlyArray<LayoutChild<TPose>>,
): { c: LayoutChild<TPose>; cell: number | null }[] {
  return children
    .map((c) => ({ c, cell: grid.indexOf(c.pose) }))
    .sort((a, b) => {
      if (a.cell !== b.cell) {
        if (a.cell === null) return 1;
        if (b.cell === null) return -1;
        return a.cell - b.cell;
      }
      return a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0;
    });
}

/** The free cell among the first `slots` whose center is nearest `at`, of those `cellsAround` it, or -1 when none is free. */
export function nearestFreeCell(
  grid: TileGrid<unknown>,
  slots: number,
  taken: ReadonlySet<number>,
  at: { x: number; y: number },
): number {
  let best = -1;
  let bestD = Infinity;
  for (const i of grid.cellsAround(at, slots)) {
    if (taken.has(i)) continue;
    const r = grid.rectAt(i);
    const dx = r.x + r.width / 2 - at.x;
    const dy = r.y + r.height / 2 - at.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
