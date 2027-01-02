import { writeWithRollback } from '../writeWithRollback';
import type { Op } from '@weasel-js/history';
import { sameList } from '@weasel-js/registry';

interface ChildOrderAdapter {
  getChildren(parentId: string | null): string[];
  setChildOrder(parentId: string | null, ids: string[]): void;
  getNode?(id: string): unknown;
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
  /** Each parent's order before the write. Refreshed by each apply, empty after one that
   *  changed nothing; arrives populated when the op is rebuilt from a snapshot. */
  prevOrders?: ChildOrder[];
  /** The orders the last apply wrote, which `fit` can make differ from `orders`. Written by `apply`. */
  wrote?: ChildOrder[];
  /** Read each order as a snapshot to put back, fitted to the children there now: an id no longer a child is left
   *  out, a child added since keeps its place after the sibling it followed, and a parent that is gone is skipped.
   *  Every inverse sets it. Without it, an order naming a node that is not a child throws, as the adapter's
   *  `setChildOrder` does. */
  fit?: boolean;
}

/** `snapshot`, an order to put back, fitted to `live`, the children there now: the ids `live` still holds in
 *  `snapshot`'s order, each followed by the children `live` added after it, and those added ahead of all of them
 *  first. */
export function fitOrder(snapshot: readonly string[], live: readonly string[]): string[] {
  const held = new Set(live);
  const named = new Set(snapshot);
  const added = new Map<string | null, string[]>();
  let anchor: string | null = null;
  for (const id of live) {
    if (named.has(id)) anchor = id;
    else {
      const list = added.get(anchor);
      if (list) list.push(id);
      else added.set(anchor, [id]);
    }
  }
  const out = [...(added.get(null) ?? [])];
  for (const id of snapshot) if (held.has(id)) out.push(id, ...(added.get(id) ?? []));
  return out;
}

/** Op: write each listed parent's whole child order; inverts to a write of the
 *  orders it replaced. Where `createMoveToIndexOp` keeps the moved ids in their
 *  current relative order, this states every position. */
export function createSetChildOrderOp(args: SetChildOrderArgs): Op {
  const { orders, label, fit } = args;
  const argsForSerial: SetChildOrderArgs = { orders, label, prevOrders: args.prevOrders, ...(args.wrote ? { wrote: args.wrote } : {}), ...(fit ? { fit } : {}) };
  let before: ChildOrder[] | null = args.prevOrders ?? null;
  let wrote: ChildOrder[] | null = args.wrote ?? null;
  return {
    name: 'setChildOrder',
    elideNoop: true,
    args: argsForSerial,
    label,
    apply(adapter) {
      const a = adapter as ChildOrderAdapter;
      const written = new Map<string | null, ChildOrder>();
      const after = new Map<string | null, ChildOrder>();
      writeWithRollback((onRollback) => {
        for (const order of orders) {
          const { parentId } = order;
          if (fit && parentId !== null && a.getNode && a.getNode(parentId) == null) continue;
          const held = a.getChildren(parentId).slice();
          const ids = fit ? fitOrder(order.ids, held) : order.ids;
          if (fit ? sameList(ids, held) : ids.every((id, index) => held[index] === id)) continue;
          a.setChildOrder(parentId, ids.slice());
          onRollback(() => a.setChildOrder(parentId, held));
          if (!written.has(parentId)) written.set(parentId, { parentId, ids: held });
          after.set(parentId, { parentId, ids: a.getChildren(parentId).slice() });
        }
      });
      before = [...written.values()];
      wrote = [...after.values()];
      argsForSerial.prevOrders = before;
      argsForSerial.wrote = wrote;
      return written.size > 0;
    },
    invert: () => createSetChildOrderOp({ orders: before ?? [], label, prevOrders: wrote ?? orders, fit: true }),
  };
}
