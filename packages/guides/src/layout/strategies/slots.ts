import type { LayoutSnap, LayoutStrategy } from '@weasel-js/core';
import { nearestSnap } from '../snaps';
import type { Arrangement, Slot } from './arrangements';
import { defaultCenterOf, sequenceLayout } from './sequence';

/** Options for `slots`. */
export interface SlotsOptions<TPose> {
  /** Where the slots are for a given child count: `rowSlots`, `gridSlots`,
   *  `ringSlots`, or a function of your own. */
  arrangement: Arrangement;
  /** The most children the container holds: past it, `slots` refuses whatever would put one more in, a drop, an
   *  arrival or a layout pass alike. Default no limit. Cap a container here rather than by having `arrangement`
   *  return fewer slots: the order of a container already holding more (a file saved before the cap) is read off
   *  where `arrangement` puts that many, and a truncated arrangement reads the children past the cap as all in its
   *  last slot. */
  capacity?: number;
  /** Which slot a drag means. Default `nearestSnap()`. */
  snap?: LayoutSnap<TPose>;
  /** The pose a child takes in a slot. Default moves the child's `x`/`y` so
   *  its `centerOf` point sits on the slot — with the default `centerOf`, its
   *  own `width`/`height` centered there — and keeps every other field. One of
   *  your own must put that same point on the slot too, or the child reads as
   *  in another slot on the next layout. */
  slotToPose?(slot: Slot, pose: TPose): TPose;
  /** The point that decides which slot a child sits in. Default is the
   *  center of a `RectPose`, and the point itself for a point pose. */
  centerOf?(pose: TPose): { x: number; y: number };
}

/** A `slotToPose` that moves a pose's `x`/`y` so its `centerOf` point lands on the slot. */
function slotToPoseFor<TPose>(centerOf: (pose: TPose) => { x: number; y: number }): (slot: Slot, pose: TPose) => TPose {
  return (slot, pose) => {
    const { x = 0, y = 0 } = pose as { x?: number; y?: number };
    const anchor = centerOf(pose);
    return { ...(pose as object), x: slot.x - (anchor.x - x), y: slot.y - (anchor.y - y) } as TPose;
  };
}

function nearestSlot(at: { x: number; y: number }, places: readonly Slot[]): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < places.length; i++) {
    const d = (places[i]!.x - at.x) ** 2 + (places[i]!.y - at.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Layout strategy that keeps its children in a sequence of slots — a row, a
 * grid, a ring — whose positions depend on how many children there are, so
 * the arrangement re-spaces itself as children come and go.
 *
 * A child's place in the sequence is the slot it sits nearest. Dropping a
 * drag on a slot inserts it there and shifts the children between; a drag
 * from outside is offered one slot more than the container holds. An insert
 * or reparent lands at the slot nearest where the child was put.
 *
 * `capacity` caps how many it holds. An arrangement that returns fewer slots
 * than the count it is asked for refuses the same way, but loses the order of
 * a container already over its limit.
 */
export function slots<TPose>(opts: SlotsOptions<TPose>): LayoutStrategy<TPose> {
  const { arrangement, capacity = Infinity } = opts;
  const centerOf = opts.centerOf ?? defaultCenterOf;
  const slotToPose = opts.slotToPose ?? slotToPoseFor(centerOf);

  return sequenceLayout<TPose>({
    snap: opts.snap ?? nearestSnap<TPose>(),
    centerOf,
    labels: { drop: 'Slot drop', shift: 'Slot shift' },

    // Read against the bounds the children were placed in, so a resize re-spaces them rather than reordering
    // them. Ties break by id, so a container nobody has arranged yet still has an order.
    order(container, children, count) {
      const places = arrangement(container.previousBounds ?? container.bounds, count);
      return children
        .map((c) => ({ c, slot: nearestSlot(centerOf(c.pose), places) }))
        .sort((a, b) => a.slot - b.slot || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0))
        .map((e) => e.c);
    },

    place(container, sequence) {
      if (sequence.length > capacity) return null;
      const places = arrangement(container.bounds, sequence.length);
      if (places.length < sequence.length) return null;
      return new Map(sequence.map((c, i) => [c.id, slotToPose(places[i]!, c.pose)]));
    },
  });
}
