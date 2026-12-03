import type { Op } from './types';
import { priorFor } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

interface SetLayerAdapter {
  setLayer(id: string, layer: string): void;
}

/** Arguments to {@link createSetLayerOp}: move node `id` from layer `from` to layer `to`. */
export interface SetLayerArgs {
  id: string;
  from: string;
  to: string;
  label?: string;
  coalesceKey?: string;
}

/** Op: set a node's `layer` tag, inverting back to what it replaced (see `Prior`). `coalesceKey`
 *  defaults to `setLayer:${id}` so successive layer changes to the same node
 *  merge into one undo entry within the history's coalesce window. Pass an
 *  explicit key to opt out. */
export function createSetLayerOp(args: SetLayerArgs): Op {
  const { id, to, label, coalesceKey = `setLayer:${id}` } = args;
  const self: SetLayerArgs = { id, from: args.from, to, label, coalesceKey };
  return {
    name: 'setLayer',
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node.layer as string, (a, b) => a === b);
      self.from = prior;
      (adapter as SetLayerAdapter).setLayer(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetLayerOp({ id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetLayerArgs>('setLayer', (args) => createSetLayerOp(args));
