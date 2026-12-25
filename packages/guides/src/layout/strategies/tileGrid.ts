import {
  dropOpsFor,
  sameValue,
  type LayoutArrival,
  type LayoutChild,
  type LayoutContainer,
  type LayoutSnap,
  type LayoutStrategy,
} from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { cellThenNearest } from '../snaps';
import { defaultCenterOf, roundingIn, sameSpot } from './sequence';
import { cellCountFor, linesFor, nearestFreeCell, packTiles, settleTiles, tileGridOf, type TileGrid, type TileShape } from './tileCells';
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

/** Whether two values of a pose field are one: numbers past rounding at `tol`, anything else by value. */
const sameField = (a: unknown, b: unknown, tol: number): boolean =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= tol || Object.is(a, b) : sameValue(a, b);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Whether `pose` already holds everything its cell settles, so mapping it again would only re-apply a change the
 * mapping makes on top of its input. `placed` is `pose` mapped into the cell and `again` is `placed` mapped once
 * more: a field the two agree on is the cell's to settle (a position, a size), and `pose` must already have it; a
 * field they differ on moves on every mapping (a `cellToPose` adding 90 to a rotation) and is the arrival's own.
 */
function holdsItsCell<TPose>(pose: TPose, placed: TPose, again: TPose, tol: number): boolean {
  if (!isRecord(placed) || !isRecord(again) || !isRecord(pose)) {
    return !sameField(again, placed, tol) || sameField(pose, placed, tol);
  }
  for (const k of Object.keys(placed)) {
    if (sameField(getOwn(again, k), placed[k], tol) && !sameField(getOwn(pose, k), placed[k], tol)) return false;
  }
  return true;
}

/** Each arrival's pose: its own cell when that is free and in reach, else the nearest free one;
 *  `null` when one finds no free cell among the first `slots`. An arrival that already holds everything its own
 *  cell settles, as a drop's `commitDrop` left it, keeps its pose rather than being mapped again. */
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
      const rect = grid.rectAt(own);
      const placed = cellToPose(rect, c.pose);
      const kept = sameSpot(shape.centerOf(placed), shape.centerOf(c.pose), container)
        && holdsItsCell(c.pose, placed, cellToPose(rect, placed), roundingIn(container));
      if (!kept) poses.set(c.id, placed);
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

    // Each child keeps the cell it sat in on the grid it was last arranged on, so a resize re-spaces the grid.
    childPoses(container, children) {
      const n = children.length;
      return settleTiles(gridOf(container.previousBounds ?? container.bounds, n), gridOf(container.bounds, n), children, cellToPose);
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
      const slots = cellCountFor(shape, n);
      // Resized in the same edit, the children already there move to their cells at the new pitch first.
      const settled = container.previousBounds === undefined ? new Map<string, TPose>() : settleTiles(
        gridOf(container.previousBounds, n - arrivals.size), grid, children.filter((c) => !arrivals.has(c.id)), cellToPose,
      );
      const seen = children.map((c) => (settled.has(c.id) ? { ...c, pose: settled.get(c.id)! } : c));
      const poses = placeArrivals(shape, container, grid, slots, seen, arrivals, cellToPose);
      if (poses === null) return null;
      for (const [id, pose] of settled) poses.set(id, pose);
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
      // Each survivor's cell, read on the grid it was last arranged on.
      const read = container.previousBounds === undefined ? before : gridOf(container.previousBounds, n + departed.size);
      const lines = linesFor(shape, n);
      if (overflow !== 'grow' || lines === linesFor(shape, n + departed.size)) {
        return { poses: packTiles(read, before, children, cellToPose) };
      }
      const bounds = before.boundsFor(lines);
      return { poses: packTiles(read, gridOf(bounds, n), children, cellToPose), bounds };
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
