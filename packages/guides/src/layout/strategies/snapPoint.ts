import {
  dropOpsFor,
  type Vec2,
  type LayoutContainer,
  type LayoutDrop,
  type LayoutDropMember,
  type DropTarget,
  type LayoutSnap,
  type LayoutStrategy,
} from '@weasel-js/core';
import { nearestWithin } from '../snaps';
import type { Rect } from '@weasel-js/geom';
import { pickFollowers, wholeDropLandings, type Offer } from './followers';

/** Which points within a container a child can snap to. */
export type SnapPattern = 'corners' | 'edges' | 'center' | 'grid';

/** Options for `snapPoint`. */
export interface SnapPointOptions<TPose> {
  pattern: SnapPattern;
  /** Spacing for the 'grid' pattern, in world units. Default 50; one that is
   *  not a positive finite number offers no points. A grid of more than 129 × 129 points
   *  offers only the 129 × 129 around the dragged child's probe (the point
   *  the snap measures from), none past its far edges. */
  gridSpacing?: number;
  /** Tolerance for the default snap policy (nearestWithin). Default Infinity. */
  tolerance?: number;
  snap?: LayoutSnap<TPose>;
}

/** Grid points either side of the dragged child's probe, on each axis, that a grid too dense to list whole offers. */
const GRID_REACH = 64;

/** The grid lines `[lo, hi]` of `count + 1` (0 to `count`) that one axis offers, around `at` when there are too many. */
function gridRange(count: number, at: number): [number, number] {
  if (count <= 2 * GRID_REACH) return [0, count];
  const mid = Math.min(Math.max(Math.round(at), GRID_REACH), count - GRID_REACH);
  return [mid - GRID_REACH, mid + GRID_REACH];
}

/** Whole grid steps across `length`, counting a last step that floating point leaves a hair short (0.3 / 0.1). */
function stepsAcross(length: number, spacing: number): number {
  const q = length / spacing;
  const r = Math.round(q);
  return Math.abs(q - r) <= 1e-9 * Math.max(1, r) ? r : Math.floor(q);
}

/** Grid line `i` from `start`, or null past `end`; a line a rounding error past `end` is `end` itself. */
function gridLine(start: number, i: number, spacing: number, end: number): number | null {
  const v = start + i * spacing;
  if (v <= end) return v;
  return v - end <= spacing * 1e-9 ? end : null;
}

function buildPoints(
  bounds: Rect,
  pattern: SnapPattern,
  gridSpacing: number,
  near: Vec2,
): Vec2[] {
  switch (pattern) {
    case 'corners':
      return [
        { x: bounds.x, y: bounds.y },
        { x: bounds.x + bounds.width, y: bounds.y },
        { x: bounds.x, y: bounds.y + bounds.height },
        { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
      ];
    case 'edges':
      return [
        { x: bounds.x + bounds.width / 2, y: bounds.y },
        { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
        { x: bounds.x, y: bounds.y + bounds.height / 2 },
        { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
      ];
    case 'center':
      return [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }];
    case 'grid': {
      const out: Vec2[] = [];
      if (!(gridSpacing > 0 && gridSpacing < Infinity)) return out;
      const [i0, i1] = gridRange(stepsAcross(bounds.width, gridSpacing), (near.x - bounds.x) / gridSpacing);
      const [j0, j1] = gridRange(stepsAcross(bounds.height, gridSpacing), (near.y - bounds.y) / gridSpacing);
      // Written so a NaN range, which a non-finite container gives, offers nothing too.
      if (!(i1 - i0 <= 2 * GRID_REACH && j1 - j0 <= 2 * GRID_REACH)) return out;
      // Counted from 0, since `i++` from an index past a safe integer never moves.
      for (let dj = 0; dj <= j1 - j0; dj++) {
        for (let di = 0; di <= i1 - i0; di++) {
          // Far along an axis cut finer than a double counts, the last index rounds past the far edge.
          const x = gridLine(bounds.x, i0 + di, gridSpacing, bounds.x + bounds.width);
          const y = gridLine(bounds.y, j0 + dj, gridSpacing, bounds.y + bounds.height);
          if (x !== null && y !== null) out.push({ x, y });
        }
      }
      return out;
    }
  }
}

/** Layout strategy that leaves children where they are but offers a fixed set
 *  of points — corners, edge midpoints, center, or a grid — for a dragged
 *  child to land on. In a drop of several, each member snaps on its own, at
 *  its own probe: two can land on one point. */
export function snapPoint<TPose extends Vec2>(
  opts: SnapPointOptions<TPose>,
): LayoutStrategy<TPose> {
  const gridSpacing = opts.gridSpacing ?? 50;
  const tolerance = opts.tolerance ?? Infinity;
  const snap = opts.snap ?? nearestWithin<TPose>({ tolerance });

  /** The points offered to `member`, its top-left anchored on each. */
  const offersFor = (container: LayoutContainer, member: LayoutDropMember<TPose>): Offer<TPose, TPose>[] =>
    buildPoints(container.bounds, opts.pattern, gridSpacing, member.probe).map((p) => {
      const pose = { ...member.pose, x: p.x, y: p.y } as TPose;
      return { at: pose, target: { pose, origin: p } };
    });

  /** The lead on `target`, and each other member on the point it snaps to. */
  const landed = (container: LayoutContainer, drop: LayoutDrop<TPose>, target: DropTarget<TPose> | null): Map<string, TPose> => {
    const [lead, ...followers] = drop.members;
    if (!lead || !target) return new Map();
    const out = new Map<string, TPose>([[lead.id, target.pose]]);
    const picked = pickFollowers(snap, followers, [], (m) => offersFor(container, m)) ?? [];
    picked.forEach((pose, i) => {
      out.set(followers[i]!.id, pose);
    });
    return out;
  };

  return {
    snap,

    childPoses(_container, children) {
      const out = new Map<string, TPose>();
      for (const c of children) out.set(c.id, c.pose);
      return out;
    },

    getDropTargets(container, _children, drop) {
      const [lead, ...followers] = drop.members;
      if (!lead) return [];
      const offered = (m: LayoutDropMember<TPose>) => offersFor(container, m);
      return wholeDropLandings(snap, followers, offered(lead), offered, () => false).map((l) => l.lead.target);
    },

    reflowPoses: (container, _children, drop, target) => landed(container, drop, target),

    commitDrop: (container, children, drop, target) =>
      dropOpsFor(children, drop, landed(container, drop, target), { drop: 'Snap drop', shift: 'Snap drop' }),
  };
}
