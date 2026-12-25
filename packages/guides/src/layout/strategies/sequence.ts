import {
  dropOpsFor,
  type ContainerBounds,
  type LayoutArrival,
  type LayoutChild,
  type LayoutContainer,
  type LayoutDrop,
  type LayoutSnap,
  type LayoutStrategy,
} from '@weasel-js/core';
import { sequenceWithArrivals } from './arrivals';

/** What makes a sequence layout a row of slots or a shelf-packed flow. */
export interface Sequencer<TPose> {
  /** `children` in sequence, read off the poses they were given when the
   *  container was last arranged for `count` children, in its
   *  `previousBounds` when it has been resized since. */
  order(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    count: number,
  ): LayoutChild<TPose>[];
  /** A pose for every child of `sequence`, or `null` when the container
   *  cannot hold them all. */
  place(container: LayoutContainer, sequence: ReadonlyArray<LayoutChild<TPose>>): Map<string, TPose> | null;
  /** The bounds the container takes to hold `sequence`, for one that sizes
   *  itself to its children. */
  resize?(container: LayoutContainer, sequence: ReadonlyArray<LayoutChild<TPose>>): ContainerBounds | undefined;
  centerOf(pose: TPose): { x: number; y: number };
  snap: LayoutSnap<TPose>;
  /** Labels for the two kinds of op a drop writes. */
  labels: { drop: string; shift: string };
}

interface IndexMeta {
  index: number;
}

/** The center of a `RectPose`, and the point itself for a point pose. */
export function defaultCenterOf(pose: unknown): { x: number; y: number } {
  const p = pose as { x?: number; y?: number; width?: number; height?: number };
  return { x: (p.x ?? 0) + (p.width ?? 0) / 2, y: (p.y ?? 0) + (p.height ?? 0) / 2 };
}

/** How far apart two lengths in `within` may be and still be one, past rounding at the container's scale. */
export function roundingIn(within: LayoutContainer): number {
  const { x, y, width, height } = within.bounds;
  // Rounding is a few ulps of where the container sits, and a little of its size for the arrangement's arithmetic.
  return 64 * Number.EPSILON * (Math.abs(x) + Math.abs(y)) + 1e-9 * (width + height);
}

/** Whether points `p` and `q` in `within` are one spot, past rounding at the container's scale. */
export function sameSpot(p: { x: number; y: number }, q: { x: number; y: number }, within: LayoutContainer): boolean {
  const tol = roundingIn(within);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
}

const withAllAt = <T,>(list: readonly T[], index: number, items: readonly T[]): T[] => [
  ...list.slice(0, index),
  ...items,
  ...list.slice(index),
];

/** The container's sequence without the drop, read against the count it was
 *  last arranged for: what stays, plus the members that came from here. */
function othersOf<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  children: ReadonlyArray<LayoutChild<TPose>>,
  drop: LayoutDrop<TPose>,
): LayoutChild<TPose>[] {
  const inside = drop.members.filter((m) => m.sourceContainerId === container.id).length;
  return seq.order(container, children, children.length + inside);
}

/** The drop's members as children, at the poses the drag proposes, in drag order. */
const selvesOf = <TPose,>(drop: LayoutDrop<TPose>): LayoutChild<TPose>[] =>
  drop.members.map((m) => ({ id: m.id, pose: m.pose, node: m.node }));

/**
 * The behavior every layout that keeps its children in one ordered sequence
 * shares: a drop inserts at an index and shifts the children after it, an
 * arrival goes in at the index that lands it nearest where it was put, and a
 * departure closes the gap. The `Sequencer` says what the order is and where
 * a sequence sits.
 */
export function sequenceLayout<TPose>(seq: Sequencer<TPose>): LayoutStrategy<TPose> {
  /** Whether `a` and `b` sit at different centers, past rounding at `within`'s scale. */
  const moved = (a: TPose, b: TPose, within: LayoutContainer): boolean =>
    !sameSpot(seq.centerOf(a), seq.centerOf(b), within);

  const arranged = (
    container: LayoutContainer,
    sequence: ReadonlyArray<LayoutChild<TPose>>,
    poses: Map<string, TPose>,
  ): LayoutArrival<TPose> => {
    const bounds = seq.resize?.(container, sequence);
    return bounds ? { poses, bounds } : { poses };
  };

  /** Where everyone sits once the drop's members take the index `target` names, together, in drag order. */
  const shifted: LayoutStrategy<TPose>['reflowPoses'] = (container, children, drop, target) => {
    if (!target) return new Map();
    const others = othersOf(seq, container, children, drop);
    return seq.place(container, withAllAt(others, (target.meta as IndexMeta).index, selvesOf(drop))) ?? new Map();
  };

  const resting = (container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>) => {
    const sequence = seq.order(container, children, children.length);
    return { sequence, poses: seq.place(container, sequence) ?? new Map(children.map((c) => [c.id, c.pose])) };
  };

  return {
    snap: seq.snap,

    childPoses: (container, children) => resting(container, children).poses,

    ...(seq.resize && {
      fit(container: LayoutContainer, children: ReadonlyArray<LayoutChild<TPose>>) {
        const { sequence, poses } = resting(container, children);
        return arranged(container, sequence, poses);
      },
    }),

    getDropTargets(container, children, drop) {
      const lead = drop.members[0];
      if (lead === undefined) return [];
      const others = othersOf(seq, container, children, drop);
      const selves = selvesOf(drop);
      const targets = [];
      for (let index = 0; index <= others.length; index++) {
        const pose = seq.place(container, withAllAt(others, index, selves))?.get(lead.id);
        if (pose === undefined) continue;
        targets.push({ pose, origin: seq.centerOf(pose), meta: { index } satisfies IndexMeta });
      }
      return targets;
    },

    reflowPoses: shifted,

    commitDrop: (container, children, drop, target) =>
      dropOpsFor(children, drop, shifted(container, children, drop, target), seq.labels),

    arrive(container, children, arrivals) {
      // A drag lands here after commitDrop has already arranged everyone for
      // the new count; read against the old one, two siblings can share a slot.
      const all = seq.order(container, children, children.length);
      const resting = seq.place(container, all);
      if (resting && children.every((c) => !moved(c.pose, resting.get(c.id)!, container))) {
        return arranged(container, all, resting);
      }
      const held = children.filter((c) => !arrivals.has(c.id));
      const joining = children.filter((c) => arrivals.has(c.id));
      const sequence = sequenceWithArrivals(seq, container, seq.order(container, held, held.length), joining);
      if (!sequence) return null;
      const poses = seq.place(container, sequence);
      return poses && arranged(container, sequence, poses);
    },

    depart(container, children, departed) {
      const sequence = seq.order(container, children, children.length + departed.size);
      const poses = seq.place(container, sequence) ?? new Map<string, TPose>();
      return arranged(container, sequence, poses);
    },
  };
}
