import type { Op } from './types';
import { sameValue } from '../scene/sameValue';
import { priorFor } from './alreadyHolds';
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

/** Op: set a node's app-defined `data` payload, inverting back to what it replaced (see `Prior`). */
export function createSetDataOp<TData>(args: SetDataArgs<TData>): Op {
  const { id, to, label, coalesceKey } = args;
  const self: SetDataArgs<TData> = { id, from: args.from, to, label, coalesceKey };
  return {
    name: 'setData',
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node.data as TData, sameValue);
      self.from = prior;
      (adapter as SetDataAdapter<TData>).setData(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetDataOp<TData>({ id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetDataArgs<unknown>>('setData', (args) => createSetDataOp(args));
