import type { Op } from './types';
import { sameValue } from '../scene/sameValue';
import { alreadyHolds } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

interface SetDataAdapter<TData> {
  setData(id: string, data: TData): void;
}

/** Arguments to {@link createSetDataOp}: replace node `id`'s data `from` → `to`. */
export interface SetDataArgs<TData> {
  id: string;
  from: TData;
  to: TData;
  label?: string;
  coalesceKey?: string;
}

/** Op: set a node's app-defined `data` payload, inverting back to `from`. */
export function createSetDataOp<TData>(args: SetDataArgs<TData>): Op {
  const { id, from, to, label, coalesceKey } = args;
  return {
    name: 'setData',
    args: { id, from, to, label, coalesceKey },
    label,
    coalesceKey,
    apply(adapter) {
      const held = alreadyHolds(adapter, id, (node) => sameValue(node.data, to)) ?? sameValue(from, to);
      (adapter as SetDataAdapter<TData>).setData(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetDataOp<TData>({ id, from: to, to: from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetDataArgs<unknown>>('setData', (args) => createSetDataOp(args));
