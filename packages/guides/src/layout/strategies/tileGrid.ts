import {
  dropOpsFor,
  type LayoutArrival,
  type LayoutChild,
  type LayoutContainer,
  type LayoutSnap,
  type LayoutStrategy,
} from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { cellThenNearest } from '../snaps';
import { defaultCenterOf, sameSpot } from './sequence';
import { linesFor, nearestFreeCell, packTiles, settleTiles, tileGridOf, type TileGrid, type TileShape } from './tileCells';
import { tileDropTargets, tileLanding } from './tileDrop';

/**
 * What a `tileGrid` does with a child past its `cols × rows` cells.
 *
 * - `'reject'` (default) — the grid holds `cols × rows` and refuses more, by
 *   any route: a drop finds no free cell, and an insert or reparent that would
 *   overfill it is reverted whole.
 * - `'grow'` — the grid adds a line of cells whenever the last one fills
 *   (a row, or a column for `flow: 'column'`) and the container grows by its
 *   pitch to hold it, and gives the line back when children leave and it
 *   empties. `rows` (or `cols`) is the minimum.
 * - `'scroll'` — the container keeps its size, and the extra children take
 *   cells past its last visible line, at the same pitch. `contentExtent`
 *   reports the region they cover, for a host to scroll over.
 */
export type TileGridOverflow = 'reject' | 'grow' | 'scroll';

/** Options for `tileGrid`. */
export interface TileGridOptions<TPose> {
  /** Columns, rounded down. Under one, or not finite, the grid has no cells. A
   *  grid more than 129 cells across or down offers a drop, or places an
   *  arrival in, only the cells within 64 of it on that axis. */
  cols: number;
  /** Rows, rounded down. Under one, or not finite, the grid has no cells. */
  rows: number;
  /** Gap between cells, in world units. Default 0. */
  gap?: number;
  /** The order cells fill in: along each row (`'row'`, the default) or down
   *  each column (`'column'`). It is also the direction an overflowing grid
   *  runs on in. */
  flow?: 'row' | 'column';
  /** What happens past `cols × rows` children. Default `'reject'`. */
  overflow?: TileGridOverflow;
  snap?: LayoutSnap<TPose>;
  /** Optional: map a cell rect + the dragged pose to the new pose. Default
   *  writes `{ x, y, width, height }` into the dragged pose (assumes
   *  `RectPose`). `dragged` is the pre-drop pose of the child being placed —
   *  use it to preserve fields the cell rect doesn't carry (e.g. rotation). */
  cellToPose?(cellRect: Rect, dragged: TPose): TPose;
  /** Optional: the point that decides which cell a child occupies — a child
   *  occupies the cell containing it. Default reads `x`/`y` plus half of
   *  `width`/`height` when the pose has them, which is the center of a
   *  `RectPose` and the point itself for a point pose. */
  centerOf?(pose: TPose): { x: number; y: number };
}

type CellToPose<TPose> = (cell: Rect, dragged: TPose) => TPose;

const LABELS = { drop: 'Tile drop', shift: 'Tile swap' };

/** Each arrival's pose: its own cell when that is free and in reach, else the nearest free one;
 *  `null` when one finds no free cell among the first `slots`. An arrival already where its own cell
 *  places it, as a drop's `commitDrop` left it, keeps its pose rather than being mapped again. */
function placeArrivals<TPose>(
  shape: TileShape<TPose>,
  container: LayoutContainer,
  grid: TileGrid<TPose>,
  slots: number,
  children: ReadonlyArray<LayoutChild<TPose>>,
  arrivals: ReadonlySet<string>,
  cellToPose: CellToPose<TPose>,
): Map<string, TPose> | null {
  const taken = new Set<number>();
  for (const c of children) {
    if (arrivals.has(c.id)) continue;
    const idx = grid.indexOf(c.pose);
    if (idx !== null) taken.add(idx);
  }
  const poses = new Map<string, TPose>();
  for (const c of children) {
    if (!arrivals.has(c.id)) continue;
    const own = grid.indexOf(c.pose);
    if (own !== null && own < slots && !taken.has(own)) {
      taken.add(own);
      const placed = cellToPose(grid.rectAt(own), c.pose);
      if (!sameSpot(shape.centerOf(placed), shape.centerOf(c.pose), container)) poses.set(c.id, placed);
      continue;
    }
    const idx = nearestFreeCell(grid, slots, taken, shape.centerOf(c.pose));
    if (idx < 0) return null;
    taken.add(idx);
    poses.set(c.id, cellToPose(grid.rectAt(idx), c.pose));
  }
  return poses;
}

/** A grid with no cells: it moves nobody, offers no drop, and refuses every arrival. */
function cellless<TPose>(snap: LayoutSnap<TPose>): LayoutStrategy<TPose> {
  return {
    snap,
    childPoses: () => new Map(),
    getDropTargets: () => [],
    reflowPoses: () => new Map(),
    commitDrop: (_container, children, drop) => dropOpsFor(children, drop, new Map(), LABELS),
    arrive: () => null,
    depart: () => ({ poses: new Map() }),
  };
}

/**
 * Layout strategy that arranges children into a grid of cells, one child per
 * cell. What happens past `cols × rows` children is the `overflow` policy.
 *
 * A child occupies the cell its pose sits in (see `centerOf`). A drag from
 * inside the container swaps with the child in the cell it lands on; a drop
 * from outside is offered only the free cells, so it lands in the nearest
 * free one. In a drop of several, each member after the first takes the cell
 * its own probe picks once those before it have theirs, and the children
 * they land on take the cells the members left. A child that joins by an insert or a reparent is placed the same
 * way, in the free cell nearest to where it was put. A child keeps its cell,
 * empty ones before it included, until a child leaves: a departure closes
 * every gap.
 */
export function tileGrid<TPose>(
  opts: TileGridOptions<TPose>,
): LayoutStrategy<TPose> {
  const cols = Math.floor(opts.cols);
  const rows = Math.floor(opts.rows);
  const byColumn = opts.flow === 'column';
  const overflow = opts.overflow ?? 'reject';
  const snap = opts.snap ?? cellThenNearest<TPose>();
  const capacity = cols * rows;
  const shape: TileShape<TPose> = {
    cols,
    rows,
    gap: opts.gap ?? 0,
    byColumn,
    overflow,
    perLine: byColumn ? rows : cols,
    minLines: byColumn ? cols : rows,
    centerOf: opts.centerOf ?? defaultCenterOf,
  };
  const cellToPose: CellToPose<TPose> =
    opts.cellToPose ?? ((cell, dragged) => {
      // Default: spread the cell rect over the dragged pose. Preserves any
      // extra fields the dragged pose carries.
      return { ...(dragged as object), ...cell } as TPose;
    });
  const gridOf = (bounds: LayoutContainer['bounds'], n: number) => tileGridOf(shape, bounds, n);
  if (!(cols >= 1 && cols < Infinity && rows >= 1 && rows < Infinity)) return cellless(snap);

  return {
    snap,

    childPoses(container, children) {
      return settleTiles(gridOf(container.bounds, children.length), children, cellToPose);
    },

    getDropTargets: (container, children, drop) => tileDropTargets(shape, cellToPose, snap, container, children, drop),

    reflowPoses: (container, children, drop, target) => tileLanding(shape, cellToPose, snap, container, children, drop, target),

    commitDrop: (container, children, drop, target) =>
      dropOpsFor(children, drop, tileLanding(shape, cellToPose, snap, container, children, drop, target), LABELS),

    arrive(container, children, arrivals): LayoutArrival<TPose> | null {
      const n = children.length;
      if (overflow === 'reject' && n > capacity) return null;
      // The grid as it stood before these joined: its pitch is the one the
      // arrivals are placed at, and a growing grid extends by it.
      const grid = gridOf(container.bounds, n - arrivals.size);
      const slots = overflow === 'reject' ? capacity : linesFor(shape, n) * shape.perLine;
      const poses = placeArrivals(shape, container, grid, slots, children, arrivals, cellToPose);
      if (poses === null) return null;
      if (overflow !== 'grow') return { poses };
      const lines = linesFor(shape, n);
      if (lines === linesFor(shape, n - arrivals.size)) return { poses };
      return { poses, bounds: grid.boundsFor(lines) };
    },

    depart(container, children, departed): LayoutArrival<TPose> {
      const n = children.length;
      // The grid as it stood with the departed still in it: a grown grid
      // gives back whole lines at that pitch, down to its declared count.
      const before = gridOf(container.bounds, n + departed.size);
      const lines = linesFor(shape, n);
      if (overflow !== 'grow' || lines === linesFor(shape, n + departed.size)) {
        return { poses: packTiles(before, before, children, cellToPose) };
      }
      const bounds = before.boundsFor(lines);
      return { poses: packTiles(before, gridOf(bounds, n), children, cellToPose), bounds };
    },

    contentExtent(container, children) {
      const grid = gridOf(container.bounds, children.length);
      // As many lines as the children fill, or reach where they already sit past those.
      let lines = Math.ceil(children.length / shape.perLine);
      for (const c of children) {
        const idx = grid.indexOf(c.pose);
        if (idx !== null) lines = Math.max(lines, Math.floor(idx / shape.perLine) + 1);
      }
      if (lines <= shape.minLines) return container.bounds;
      const reach = grid.boundsFor(lines);
      return overflow === 'grow'
        ? container.bounds
        : { ...reach, width: Math.max(reach.width, container.bounds.width), height: Math.max(reach.height, container.bounds.height) };
    },
  };
}
