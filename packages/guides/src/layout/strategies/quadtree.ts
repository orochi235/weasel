import type { Rect } from '@weasel-js/geom';
import {
  dropOpsFor,
  sameValue,
  type ContainerBounds,
  type DropTarget,
  type LayoutChild,
  type LayoutContainer,
  type LayoutDrop,
  type LayoutDropMember,
  type LayoutSnap,
  type LayoutStrategy,
} from '@weasel-js/core';
import { containedThenNearest } from '../snaps';
import { defaultCenterOf } from './sequence';
import { landedFollowers, landingTarget, pickFollowers, wholeDropLandings, type Offer } from './followers';


/** Options for `quadtree`. */
export interface QuadtreeOptions<TPose> {
  /** How many times the container may be quartered, rounded down and held to 0–7 (a 128 × 128 grid at its
   *  finest). Default 4, a 16 × 16 grid, which is also what `NaN` gives. */
  maxDepth?: number;
  /** Which free cell a drag means. Default `containedThenNearest()`. */
  snap?: LayoutSnap<TPose>;
  /** The length a cell's shorter side must reach to hold the child. Default
   *  is the larger of the pose's `width` and `height`. */
  sizeOf?(pose: TPose): number;
  /** The pose a child takes in a cell. Default centers the child's own size
   *  in the cell and keeps every other field. */
  cellToPose?(cell: Rect, pose: TPose): TPose;
  /** The point that decides which cell a child sits in. Default is the
   *  center of a `RectPose`, and the point itself for a point pose. */
  centerOf?(pose: TPose): { x: number; y: number };
}

/** One cell a child holds: {@link QuadtreeStrategy.cells}. */
export interface QuadtreeCell {
  id: string;
  /** How many times the container was quartered to reach the cell. */
  depth: number;
  rect: Rect;
}

/** A `quadtree` layout, which also reports the cells it has given out. */
export interface QuadtreeStrategy<TPose> extends LayoutStrategy<TPose> {
  /** The cell each child holds, largest first: what a debug overlay draws. */
  cells(container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>): QuadtreeCell[];
}

interface Cell {
  depth: number;
  col: number;
  row: number;
}

/** The deepest a quadtree quarters: past it a drag's free cells alone number in the tens of thousands. */
const MAX_DEPTH = 7;

const keyOf = (depth: number, col: number, row: number): number => (depth << 16) | (col << 8) | row;

/** The cells given out, and every cell holding one of them, for telling a free cell in a few lookups. */
interface Taken {
  cells: Cell[];
  held: Set<number>;
  above: Set<number>;
}

function takenOf(cells: readonly Cell[]): Taken {
  const taken: Taken = { cells: [], held: new Set(), above: new Set() };
  for (const cell of cells) take(taken, cell);
  return taken;
}

function take(taken: Taken, cell: Cell): void {
  taken.cells.push(cell);
  taken.held.add(keyOf(cell.depth, cell.col, cell.row));
  for (let d = cell.depth - 1, shift = 1; d >= 0; d--, shift++) taken.above.add(keyOf(d, cell.col >> shift, cell.row >> shift));
}

/** Whether a cell is free: nobody holds it, a cell holding it, or a cell inside it. */
function isFree(taken: Taken, cell: Cell): boolean {
  if (taken.above.has(keyOf(cell.depth, cell.col, cell.row))) return false;
  for (let d = cell.depth, shift = 0; d >= 0; d--, shift++) {
    if (taken.held.has(keyOf(d, cell.col >> shift, cell.row >> shift))) return false;
  }
  return true;
}

/** Whether two cells cover any of the same ground: one is the other or sits inside it. */
function overlaps(a: Cell, b: Cell): boolean {
  const [hi, lo] = a.depth <= b.depth ? [a, b] : [b, a];
  const shift = lo.depth - hi.depth;
  return lo.col >> shift === hi.col && lo.row >> shift === hi.row;
}

function rectOf(bounds: ContainerBounds, cell: Cell): Rect {
  const width = bounds.width / 2 ** cell.depth;
  const height = bounds.height / 2 ** cell.depth;
  return { x: bounds.x + cell.col * width, y: bounds.y + cell.row * height, width, height }
};

/** The free cell at `depth` nearest `at`: the one holding it, if that is free. */
function freeCell(bounds: ContainerBounds, taken: Taken, depth: number, at: { x: number; y: number }): Cell | null {
  const n = 2 ** depth;
  const col = Math.floor(((at.x - bounds.x) / bounds.width) * n);
  const row = Math.floor(((at.y - bounds.y) / bounds.height) * n);
  if (col >= 0 && col < n && row >= 0 && row < n && isFree(taken, { depth, col, row })) return { depth, col, row };
  let best: Cell | null = null;
  let bestD = Infinity;
  for (const cell of freeCells(taken, depth)) {
    const r = rectOf(bounds, cell);
    const d = (r.x + r.width / 2 - at.x) ** 2 + (r.y + r.height / 2 - at.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = cell;
    }
  }
  return best;
}

function freeCells(taken: Taken, depth: number): Cell[] {
  const out: Cell[] = [];
  const n = 2 ** depth;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const cell = { depth, col, row };
      if (isFree(taken, cell)) out.push(cell);
    }
  }
  return out;
}

function defaultSizeOf(pose: unknown): number {
  const { width = 0, height = 0 } = pose as { width?: number; height?: number };
  return Math.max(width, height);
}

function defaultCellToPose<TPose>(cell: Rect, pose: TPose): TPose {
  const { width = 0, height = 0 } = pose as { width?: number; height?: number };
  return {
    ...(pose as object),
    x: cell.x + (cell.width - width) / 2,
    y: cell.y + (cell.height - height) / 2,
  } as TPose;
}

/**
 * Layout strategy that quarters its container as far as each child needs: a
 * child holds the smallest cell that fits it, so large and small children
 * share one container without a fixed grid. A cell is free while it, the
 * cells it sits inside, and the cells inside it hold nobody.
 *
 * A drag is offered the free cells of its own size; in a drop of several,
 * each member after the first takes the free cell its own probe picks once
 * those before it have theirs. Children never move to make room: a child that finds its cell covered goes to the nearest free
 * one, and an arrival with no free cell of its size is refused.
 */
export function quadtree<TPose>(opts: QuadtreeOptions<TPose> = {}): QuadtreeStrategy<TPose> {
  const asked = Math.floor(opts.maxDepth ?? 4);
  const maxDepth = Number.isNaN(asked) ? 4 : Math.min(MAX_DEPTH, Math.max(0, asked));
  const snap = opts.snap ?? containedThenNearest<TPose>();
  const cellToPose = opts.cellToPose ?? defaultCellToPose;
  const centerOf = opts.centerOf ?? defaultCenterOf;
  const sizeOf = opts.sizeOf ?? defaultSizeOf;

  /** The deepest level whose cells still hold a child of this pose. */
  function depthOf(bounds: ContainerBounds, pose: TPose): number {
    const size = sizeOf(pose);
    const side = Math.min(bounds.width, bounds.height);
    let depth = 0;
    while (depth < maxDepth && side / 2 ** (depth + 1) >= size) depth++;
    return depth;
  }

  /** A cell for every child that finds one, larger children first so a small
   *  one never takes the corner of a cell a large one needs whole. */
  function assign(bounds: ContainerBounds, children: ReadonlyArray<LayoutChild<TPose>>, held: readonly Cell[] = []) {
    const taken = takenOf(held);
    const cells = new Map<string, Cell>();
    const bySize = children
      .map((c) => ({ c, depth: depthOf(bounds, c.pose) }))
      .sort((a, b) => a.depth - b.depth || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
    for (const { c, depth } of bySize) {
      const cell = freeCell(bounds, taken, depth, centerOf(c.pose));
      if (!cell) continue;
      take(taken, cell);
      cells.set(c.id, cell);
    }
    return { cells, taken };
  }

  /** What a drop member is offered in `container` beside `children`: the free cells of its size, with `held` taken. */
  const offersIn = (container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>) => {
    const resident = assign(container.bounds, children).taken.cells;
    return (m: LayoutDropMember<TPose>, held: readonly Cell[]): Offer<TPose, Cell>[] =>
      freeCells(takenOf([...resident, ...held]), depthOf(container.bounds, m.pose)).map((cell) => {
        const hitBounds = rectOf(container.bounds, cell);
        const target = {
          pose: cellToPose(hitBounds, m.pose),
          origin: { x: hitBounds.x + hitBounds.width / 2, y: hitBounds.y + hitBounds.height / 2 },
          hitBounds,
          meta: cell,
        };
        return { at: cell, target };
      });
  };

  /** The lead on `target`, and each other member in the cell its probe picks. */
  const landed = (
    container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>, drop: LayoutDrop<TPose>, target: DropTarget<TPose> | null,
  ): Map<string, TPose> => {
    const [lead, ...followers] = drop.members;
    if (!lead || !target) return new Map();
    const out = new Map<string, TPose>([[lead.id, target.pose]]);
    const cells =
      landedFollowers<Cell>(target, followers.length) ?? pickFollowers(snap, followers, [target.meta as Cell], offersIn(container, children));
    cells?.forEach((cell, i) => {
      out.set(followers[i]!.id, cellToPose(rectOf(container.bounds, cell), followers[i]!.pose));
    });
    return out;
  };

  return {
    snap,

    childPoses(container, children) {
      const { cells } = assign(container.bounds, children);
      return new Map(
        children.map((c) => {
          const cell = cells.get(c.id);
          return [c.id, cell ? cellToPose(rectOf(container.bounds, cell), c.pose) : c.pose];
        }),
      );
    },

    getDropTargets(container, children, drop) {
      const [lead, ...followers] = drop.members;
      if (!lead) return [];
      const offered = offersIn(container, children);
      return wholeDropLandings(snap, followers, offered(lead, []), offered, overlaps).map(landingTarget);
    },

    reflowPoses: (container, children, drop, target) => landed(container, children, drop, target),

    commitDrop: (container, children, drop, target) =>
      dropOpsFor(children, drop, landed(container, children, drop, target), { drop: 'Quadtree drop', shift: 'Quadtree drop' }),

    // The residents go to the cells their places were reckoned in, which a resize in the same edit can move.
    arrive(container, children, arrivals) {
      const held = children.filter((c) => !arrivals.has(c.id));
      const residents = assign(container.bounds, held);
      const joining = children.filter((c) => arrivals.has(c.id));
      const { cells } = assign(container.bounds, joining, residents.taken.cells);
      if (cells.size < joining.length) return null;
      const poses = new Map<string, TPose>();
      for (const c of joining) poses.set(c.id, cellToPose(rectOf(container.bounds, cells.get(c.id)!), c.pose));
      for (const c of held) {
        const cell = residents.cells.get(c.id);
        const pose = cell && cellToPose(rectOf(container.bounds, cell), c.pose);
        if (pose !== undefined && !sameValue(pose, c.pose)) poses.set(c.id, pose);
      }
      return { poses };
    },

    cells(container, children) {
      const { cells } = assign(container.bounds, children);
      return [...cells]
        .map(([id, cell]) => ({ id, depth: cell.depth, rect: rectOf(container.bounds, cell) }))
        .sort((a, b) => a.depth - b.depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    },
  };
}
