import type { Op } from './types';
import { alreadyHolds } from './alreadyHolds';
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

/** Op: set a node's `layer` tag, inverting back to `from`. `coalesceKey`
 *  defaults to `setLayer:${id}` so successive layer changes to the same node
 *  merge into one undo entry within the history's coalesce window. Pass an
 *  explicit key to opt out. */
export function createSetLayerOp(args: SetLayerArgs): Op {
  const { id, from, to, label, coalesceKey = `setLayer:${id}` } = args;
  return {
    name: 'setLayer',
    args: { id, from, to, label, coalesceKey },
    label,
    coalesceKey,
    apply(adapter) {
      const held = alreadyHolds(adapter, id, (node) => node.layer === to) ?? from === to;
      (adapter as SetLayerAdapter).setLayer(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetLayerOp({ id, from: to, to: from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetLayerArgs>('setLayer', (args) => createSetLayerOp(args));
