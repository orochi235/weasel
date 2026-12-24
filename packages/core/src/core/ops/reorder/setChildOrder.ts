import { writeWithRollback } from '../writeWithRollback';
import type { Op } from '../types';
import { registerKitOpFactory } from '../registry';

interface ChildOrderAdapter {
  getChildren(parentId: string | null): string[];
  setChildOrder(parentId: string | null, ids: string[]): void;
}

/** One parent's children, in order. */
export interface ChildOrder {
  parentId: string | null;
  ids: string[];
}

/** Arguments to {@link createSetChildOrderOp}: the whole child order to write, per parent. */
export interface SetChildOrderArgs {
  orders: ChildOrder[];
  label?: string;
  /** Each parent's order before the write. Refreshed after each successful apply;
   *  arrives populated when the op is rebuilt from a snapshot. */
  prevOrders?: ChildOrder[];
}

/** Op: write each listed parent's whole child order; inverts to a write of the
 *  orders it replaced. Where `createMoveToIndexOp` keeps the moved ids in their
 *  current relative order, this states every position. */
export function createSetChildOrderOp(args: SetChildOrderArgs): Op {
  const { orders, label } = args;
  const argsForSerial: SetChildOrderArgs = { orders, label, prevOrders: args.prevOrders };
  let before: ChildOrder[] | null = args.prevOrders ?? null;
  return {
    name: 'setChildOrder',
    args: argsForSerial,
    label,
    apply(adapter) {
      const a = adapter as ChildOrderAdapter;
      const snapshots = writeWithRollback((onRollback) => {
        const written = new Map<string | null, ChildOrder>();
        for (const { parentId, ids } of orders) {
          const held = a.getChildren(parentId).slice();
          if (ids.every((id, index) => held[index] === id)) continue;
          a.setChildOrder(parentId, ids.slice());
          onRollback(() => a.setChildOrder(parentId, held));
          if (!written.has(parentId)) written.set(parentId, { parentId, ids: held });
        }
        return [...written.values()];
      });
      if (snapshots.length === 0) return false;
      before = snapshots;
      argsForSerial.prevOrders = snapshots;
      return true;
    },
    invert: () => createSetChildOrderOp({ orders: before ?? [], label, prevOrders: orders }),
  };
}

registerKitOpFactory<SetChildOrderArgs>('setChildOrder', (args) => createSetChildOrderOp(args));
