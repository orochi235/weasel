import { writeWithRollback } from '../writeWithRollback';
import { sameList } from '@weasel-js/registry';
import type { Op } from '../types';
import { registerKitOpFactory } from '../registry';
import {
  bringForward,
  sendBackward,
  bringToFront,
  sendToBack,
  moveToIndex,
} from './algorithms';

import { createSetChildOrderOp } from './setChildOrder';

export { canBringForward, canSendBackward } from './algorithms';
export { createSetChildOrderOp, type ChildOrder, type SetChildOrderArgs } from './setChildOrder';

interface ReorderAdapter {
  getParent(id: string): string | null;
  getChildren(parentId: string | null): string[];
  setChildOrder(parentId: string | null, ids: string[]): void;
  getNode?(id: string): { layer?: string } | undefined;
}

type ReorderFn = (list: string[], ids: string[]) => string[];

/**
 * `children` reordered by `direction` for `moving`, each layer apart: paint order is layer-major, so a step passes the
 * next sibling on the same layer, and siblings on other layers keep their slots. `layerOf` answering `undefined`
 * throughout (a store with no layers) reorders the list whole.
 */
export function reorderSiblings(
  children: readonly string[],
  moving: readonly string[],
  direction: ReorderDirection,
  layerOf: (id: string) => string | undefined,
): string[] {
  const { fn } = REORDER_DIRECTIONS[direction];
  const slots = new Map<string | undefined, number[]>();
  children.forEach((id, i) => {
    const layer = layerOf(id);
    const held = slots.get(layer);
    if (held) held.push(i);
    else slots.set(layer, [i]);
  });
  const out = children.slice();
  for (const indices of slots.values()) {
    const after = fn(indices.map((i) => children[i]), moving as string[]);
    indices.forEach((slot, k) => { out[slot] = after[k]; });
  }
  return out;
}

/** One parent's child order before a reorder, kept so undo can restore it. */
export interface ReorderRestoreEntry {
  parentId: string | null;
  before: string[];
}

/** Arguments to {@link createReorderOp}: move `ids` in paint order, one step or to the front/back. */
export interface ReorderArgs {
  ids: string[];
  direction: ReorderDirection;
  label?: string;
  /** Pre-mutation child order per touched parent. Filled in on first apply;
   *  arrives populated when the op is rebuilt from a snapshot. */
  prevOrders?: ReorderRestoreEntry[];
}

/**
 * Build an op that, on apply, partitions `ids` by their current parent,
 * runs {@link reorderSiblings} per parent, and writes the
 * result back via setChildOrder. Records before-state per parent so invert
 * is exact.
 *
 * `prevOrders` is that before-state, mirrored into the op's serialized args
 * on first apply. A deserialized op has never run its own `apply`, so its
 * invert has nothing to capture — reading it back from the args is what lets
 * a reorder survive a reload, the same trick `createMoveToIndexOp` uses.
 */
function createPartitionedReorderOp(args: {
  ids: string[];
  direction: ReorderDirection;
  label?: string;
  prevOrders?: ReorderRestoreEntry[];
}): Op {
  const { ids, direction, label, prevOrders } = args;
  const argsForSerial: ReorderArgs = {
    ids,
    direction,
    label,
    prevOrders: prevOrders ? prevOrders.map((e) => ({ ...e, before: e.before.slice() })) : undefined,
  };
  let restore: ReorderRestoreEntry[] | null =
    prevOrders ? prevOrders.map((e) => ({ ...e, before: e.before.slice() })) : null;

  return {
    name: 'reorder',
    args: argsForSerial,
    label,
    apply(adapter) {
      const a = adapter as ReorderAdapter;
      const layerOf = (id: string): string | undefined => a.getNode?.(id)?.layer;
      // Partition ids by current parent.
      const byParent = new Map<string | null, string[]>();
      for (const id of ids) {
        const parent = a.getParent(id);
        const list = byParent.get(parent) ?? [];
        list.push(id);
        byParent.set(parent, list);
      }
      const snapshots: ReorderRestoreEntry[] = [];
      writeWithRollback((onRollback) => {
        for (const [parentId, parentIds] of byParent) {
          const before = a.getChildren(parentId).slice();
          const after = reorderSiblings(before, parentIds, direction, layerOf);
          if (sameList(before, after)) continue;
          a.setChildOrder(parentId, after);
          onRollback(() => a.setChildOrder(parentId, before));
          snapshots.push({ parentId, before });
        }
      });
      restore = snapshots;
      argsForSerial.prevOrders = snapshots.map((e) => ({ ...e, before: e.before.slice() }));
      return snapshots.length > 0;
    },
    invert() {
      const captured = restore;
      return {
        ...createSetChildOrderOp({
          orders: (captured ?? []).map((e) => ({ parentId: e.parentId, ids: e.before })),
          label,
        }),
        invert: () =>
          createPartitionedReorderOp({
            ids, direction, label, prevOrders: captured ?? undefined,
          }),
      };
    },
  };
}

/** Direction of a sibling z-order reorder. */
export type ReorderDirection = 'forward' | 'backward' | 'front' | 'back';

const REORDER_DIRECTIONS: Record<ReorderDirection, { fn: ReorderFn; defaultLabel: string }> = {
  forward:  { fn: bringForward,  defaultLabel: 'Bring forward' },
  backward: { fn: sendBackward,  defaultLabel: 'Send backward' },
  front:    { fn: bringToFront,  defaultLabel: 'Bring to front' },
  back:     { fn: sendToBack,    defaultLabel: 'Send to back' },
};

/**
 * Op: shift each id within its parent's child order per `direction`, among the siblings on its own layer
 * (read through the adapter's `getNode`), siblings on other layers keeping their slots:
 *   - `'forward'`  — bump one step toward the top
 *   - `'backward'` — bump one step toward the bottom
 *   - `'front'`    — move to the top, preserving relative order
 *   - `'back'`     — move to the bottom, preserving relative order
 */
export function createReorderOp(args: ReorderArgs): Op {
  const { ids, direction, label, prevOrders } = args;
  const { defaultLabel } = REORDER_DIRECTIONS[direction];
  return createPartitionedReorderOp({
    ids, direction, label: label ?? defaultLabel, prevOrders,
  });
}

registerKitOpFactory<ReorderArgs>('reorder', (args) => createReorderOp(args));

/** Arguments to {@link createMoveToIndexOp}: move `ids` to `index` under `parentId`. */
export interface MoveToIndexArgs {
  ids: string[];
  parentId: string | null;
  index: number;
  label?: string;
  /** The last order replaced, used to invert a deserialized op before it is applied again. */
  prevPositions?: string[];
}

/** Op: move all `ids` to a contiguous block starting at `index` within `parentId`'s child order. */
export function createMoveToIndexOp(args: MoveToIndexArgs): Op {
  const { ids, parentId, label } = args;
  const index = serialIndex(args.index);
  const argsForSerial: MoveToIndexArgs = {
    ids,
    parentId,
    index,
    label,
    prevPositions: args.prevPositions ? args.prevPositions.slice() : undefined,
  };
  let before: string[] | null = args.prevPositions ? args.prevPositions.slice() : null;

  return {
    name: 'moveToIndex',
    args: argsForSerial,
    label: label ?? 'Move to index',
    apply(adapter) {
      const a = adapter as ReorderAdapter;
      // Filter to ids whose current parent matches target parent.
      const eligible = ids.filter((id) => a.getParent(id) === parentId);
      const current = a.getChildren(parentId).slice();
      const after = moveToIndex(current, eligible, index);
      if (sameList(current, after)) return false;
      a.setChildOrder(parentId, after);
      before = current;
      argsForSerial.prevPositions = current.slice();
      return true;
    },
    invert() {
      const captured = before;
      return {
        ...createSetChildOrderOp({ orders: captured ? [{ parentId, ids: captured }] : [], label }),
        invert: () =>
          createMoveToIndexOp({
            ids, parentId, index, label, prevPositions: captured ?? undefined,
          }),
      };
    },
  };
}

registerKitOpFactory<MoveToIndexArgs>('moveToIndex', (args) => createMoveToIndexOp(args));

/** `index` as a finite integer `moveToIndex` places alike, since JSON writes `Infinity` and `NaN` as `null`, which
 *  a rebuilt op reads as 0: a move to the top would reload as a move to the bottom. */
function serialIndex(index: number): number {
  if (index === Infinity) return Number.MAX_SAFE_INTEGER;
  return Number.isFinite(index) ? Math.trunc(index) : 0;
}
