import { writeWithRollback } from './writeWithRollback';
import type { Op } from '@weasel-js/history';
import { sameList } from '@weasel-js/registry';
import { captureSlot, resolveSlot, serialSlot, slotFromIndex, type OrderedReader, type SiblingSlot } from './slot';

interface ReparentAdapter extends OrderedReader {
  /** Where `id` sits now. An adapter that has it is read over `fromParentId`, which a caller can have stale. */
  getParent?(id: string): string | null;
  setParent(id: string, parentId: string | null): void;
  /** Move one child to `index` among its siblings, refused where that child is locked. Preferred over
   *  `setChildOrder`, which works around a locked sibling by moving the others. */
  placeChild?(id: string, index: number): void;
  /** Sibling-order write, paired with `getChildren`. */
  setChildOrder(parentId: string | null, ids: string[]): void;
}

/** Arguments to {@link createReparentOp}: move node `id` from one parent to another. */
export interface ReparentArgs {
  id: string;
  fromParentId: string | null;
  toParentId: string | null;
  /** Sibling ordinal under the old parent. Sugar for `fromSlot: { index }`,
   *  and only a seed: `apply` re-observes the node's full slot through the
   *  adapter and that observation supersedes this. */
  fromIndex?: number;
  /** Sibling ordinal under the new parent. Sugar for `toSlot: { index }`.
   *  Omit to append. */
  toIndex?: number;
  /** Slot under the old parent, anchor included. `invert()` forwards it as
   *  the destination slot; without it undo re-parents with no position and
   *  the node lands last, quietly changing paint order. */
  fromSlot?: SiblingSlot;
  /** Slot under the new parent, anchor included. Omit to append. */
  toSlot?: SiblingSlot;
  label?: string;
  coalesceKey?: string;
}

/** Move `id` to `slot` among `parentId`'s children, answering whether that wrote. No-op when `id` isn't
 *  there or is already in place. */
function placeAt(
  a: ReparentAdapter,
  parentId: string | null,
  id: string,
  slot: SiblingSlot,
): boolean {
  const current = a.getChildren(parentId);
  const from = current.indexOf(id);
  if (from < 0) return false;
  const next = current.slice();
  next.splice(from, 1);
  const resolved = resolveSlot(next, slot);
  const to = resolved === undefined ? next.length : Math.max(0, Math.min(resolved, next.length));
  if (from === to) return false;
  if (a.placeChild) a.placeChild(id, to);
  else {
    next.splice(to, 0, id);
    a.setChildOrder(parentId, next);
  }
  return true;
}

/** Present when the caller named a destination at all; `undefined` leaves
 *  placement to the adapter. */
function optionalSlot(slot: SiblingSlot | undefined, index: number | undefined): SiblingSlot | undefined {
  if (slot) return serialSlot(slot);
  return index === undefined ? undefined : slotFromIndex(index);
}

/**
 * Op: change `id`'s parent and sibling slot, inverting back to the prior
 * parent and slot.
 *
 * Reports a no-op when the node stays under the parent it had, in the order
 * it had there.
 *
 * `coalesceKey` defaults to `reparent:${id}` so successive reparents of the
 * same id batch-merge cleanly.
 */
export function createReparentOp(args: ReparentArgs): Op {
  const {
    id, toParentId,
    label = 'Reparent', coalesceKey = `reparent:${id}`,
  } = args;
  let { fromParentId } = args;
  let fromSlot = optionalSlot(args.fromSlot, args.fromIndex);
  const toSlot = optionalSlot(args.toSlot, args.toIndex);
  const argsForSerial: ReparentArgs = {
    id, fromParentId, toParentId, fromSlot, toSlot, label, coalesceKey,
  };
  return {
    name: 'reparent',
    args: argsForSerial,
    label,
    coalesceKey,
    apply(adapter) {
      const a = adapter as ReparentAdapter;
      const live = a.getParent?.(id);
      const parent = live !== undefined && a.getChildren(live).includes(id) ? live : fromParentId;
      const before = a.getChildren(parent).slice();
      const observed = captureSlot(a, parent, id);
      fromParentId = argsForSerial.fromParentId = parent;
      if (observed) fromSlot = argsForSerial.fromSlot = observed;
      // Staying under the same parent at a named slot is a reorder at most:
      // setParent would append and then move it back, two writes for none.
      if (toSlot && observed && parent === toParentId) return placeAt(a, parent, id, toSlot) ? undefined : false;
      writeWithRollback((onRollback) => {
        a.setParent(id, toParentId);
        onRollback(() => {
          if (parent !== toParentId) a.setParent(id, parent);
          if (!sameList(before, a.getChildren(parent))) a.setChildOrder(parent, before);
        });
        if (toSlot) placeAt(a, toParentId, id, toSlot);
      });
      return parent === toParentId && sameList(before, a.getChildren(toParentId)) ? false : undefined;
    },
    invert() {
      return createReparentOp({
        id,
        fromParentId: toParentId,
        toParentId: fromParentId,
        fromSlot: toSlot,
        toSlot: fromSlot,
        label,
        coalesceKey,
      });
    },
  };
}
