import type { Rect } from '@weasel-js/geom';
import type { ContainerBounds, LayoutChild, LayoutContainer, LayoutSnap, LayoutStrategy } from '@weasel-js/core';
import { nearestSnap } from '../snaps';
import { sequenceLayout } from './sequence';


/** Whether `reach` passes `limit` by more than floating-point rounding. */
const exceeds = (reach: number, limit: number): boolean => reach - limit > Math.abs(limit) * 1e-12;

/**
 * What `pack` does when its shelves run past the container's height.
 *
 * - `'reject'` (default) — refuse the child that would not fit, by any route.
 * - `'grow'` — the container's height follows its content, never below
 *   `minHeight`.
 * - `'scroll'` — the container keeps its size and the shelves run on below
 *   it; `contentExtent` reports the region they cover.
 */
export type PackOverflow = 'reject' | 'grow' | 'scroll';

/** Options for `pack`. */
export interface PackOptions<TPose> {
  /** Space between neighbors on a shelf and between shelves, in world units. Default 0. */
  gap?: number;
  /** What happens past the container's height. Default `'reject'`. */
  overflow?: PackOverflow;
  /** The least height a `'grow'` container shrinks to. Default 0. */
  minHeight?: number;
  /** Which index a drag means. Default `nearestSnap()`. */
  snap?: LayoutSnap<TPose>;
  /** A child's box. Default reads `x`, `y`, `width`, and `height` off the pose. */
  rectOf?(pose: TPose): Rect;
  /** `pose` with its box's top-left at `at`. Default writes `x` and `y`. */
  moveTo?(pose: TPose, at: { x: number; y: number }): TPose;
}

/** `sequence`, read shelf by shelf, with each child slid left along its own shelf to close the gaps: every shelf
 *  stays at its height, so this never needs more room than the children already take. */
function closeShelfGaps<TPose>(
  bounds: ContainerBounds,
  sequence: ReadonlyArray<LayoutChild<TPose>>,
  gap: number,
  rectOf: (pose: TPose) => Rect,
  moveTo: (pose: TPose, at: { x: number; y: number }) => TPose,
): Map<string, TPose> {
  const poses = new Map<string, TPose>();
  let shelf = NaN;
  let x = 0;
  for (const c of sequence) {
    const r = rectOf(c.pose);
    if (r.y !== shelf) {
      shelf = r.y;
      x = bounds.x;
    }
    poses.set(c.id, moveTo(c.pose, { x, y: r.y }));
    x += r.width + gap;
  }
  return poses;
}

/**
 * Layout strategy that packs children of any size onto shelves: left to
 * right at their own sizes, wrapping at the container's width, each shelf as
 * tall as its tallest child. A child wider than the container is refused.
 *
 * The children's order is the order they read in — shelf by shelf, left to
 * right. A drop inserts at the index nearest the pointer and everything after
 * it reflows.
 */
export function pack<TPose>(opts: PackOptions<TPose> = {}): LayoutStrategy<TPose> {
  const gap = opts.gap ?? 0;
  const overflow = opts.overflow ?? 'reject';
  const minHeight = opts.minHeight ?? 0;
  const rectOf = opts.rectOf ?? ((pose: TPose) => pose as unknown as Rect);
  const moveTo = opts.moveTo ?? ((pose: TPose, at) => ({ ...(pose as object), ...at }) as TPose);

  // Only a child with no width or no height shares its successor's top-left
  // when shelved, so it reads first among a tie; ids break the rest, so
  // children nobody has arranged yet still have an order.
  const readingOrder = (children: ReadonlyArray<LayoutChild<TPose>>): LayoutChild<TPose>[] =>
    children
      .map((c) => {
        const r = rectOf(c.pose);
        return { c, r, solid: r.width > 0 && r.height > 0 ? 1 : 0 };
      })
      .sort((a, b) =>
        a.r.y - b.r.y || a.r.x - b.r.x || a.solid - b.solid || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0))
      .map((e) => e.c);

  /** Shelf every child of `sequence`, and the height the shelves reach. Null when one is too wide. */
  function shelve(
    bounds: ContainerBounds,
    sequence: ReadonlyArray<LayoutChild<TPose>>,
  ): { poses: Map<string, TPose>; height: number } | null {
    const poses = new Map<string, TPose>();
    let x = 0;
    let y = 0;
    let shelf = 0;
    for (const c of sequence) {
      const { width, height } = rectOf(c.pose);
      if (exceeds(width, bounds.width)) return null;
      if (x > 0 && exceeds(x + width, bounds.width)) {
        y += shelf + gap;
        x = 0;
        shelf = 0;
      }
      poses.set(c.id, moveTo(c.pose, { x: bounds.x + x, y: bounds.y + y }));
      x += width + gap;
      shelf = Math.max(shelf, height);
    }
    return { poses, height: y + shelf };
  }

  function place(container: LayoutContainer, sequence: ReadonlyArray<LayoutChild<TPose>>): Map<string, TPose> | null {
    const shelved = shelve(container.bounds, sequence);
    if (!shelved) return null;
    return overflow === 'reject' && exceeds(shelved.height, container.bounds.height) ? null : shelved.poses;
  }

  const layout = sequenceLayout<TPose>({
    snap: opts.snap ?? nearestSnap<TPose>(),
    labels: { drop: 'Pack drop', shift: 'Pack shift' },
    centerOf(pose) {
      const r = rectOf(pose);
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    },

    order: (_container, children) => readingOrder(children),

    place,

    resize(container, sequence) {
      if (overflow !== 'grow') return undefined;
      const shelved = shelve(container.bounds, sequence);
      if (!shelved) return undefined;
      const height = Math.max(minHeight, shelved.height);
      return height === container.bounds.height ? undefined : { ...container.bounds, height };
    },
  });

  return {
    ...layout,
    // Shelving the survivors afresh can need more height than they had; then each keeps its shelf instead.
    depart(container, children, departed) {
      const sequence = readingOrder(children);
      if (place(container, sequence)) return layout.depart!(container, children, departed);
      return { poses: closeShelfGaps(container.bounds, sequence, gap, rectOf, moveTo) };
    },
    // Measured over the poses the children rest at, which are their own when no shelving fits.
    contentExtent(container, children) {
      let reach = 0;
      for (const pose of layout.childPoses(container, children).values()) {
        const r = rectOf(pose);
        reach = Math.max(reach, r.y + r.height - container.bounds.y);
      }
      return { ...container.bounds, height: Math.max(container.bounds.height, reach) };
    },
  };
}
