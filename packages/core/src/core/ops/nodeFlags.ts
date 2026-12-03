import type { Op } from './types';
import { priorFor } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

interface NodeFlagAdapter {
  setHidden(id: string, hidden: boolean): void;
  setLocked(id: string, locked: boolean): void;
}

/** Arguments to {@link createSetHiddenOp} and {@link createSetLockedOp}: set
 *  node `id`'s flag `from` → `to`. */
export interface NodeFlagArgs {
  id: string;
  from: boolean;
  to: boolean;
  label?: string;
  coalesceKey?: string;
}

function flagOp(name: 'setHidden' | 'setLocked', args: NodeFlagArgs): Op {
  const { id, to, label, coalesceKey } = args;
  const self: NodeFlagArgs = { id, from: args.from, to, label, coalesceKey };
  return {
    name,
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      const flag = name === 'setHidden' ? 'hidden' : 'locked';
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node[flag] === true, (a, b) => a === b);
      self.from = prior;
      (adapter as NodeFlagAdapter)[name](id, to);
      return held ? false : undefined;
    },
    invert() {
      return flagOp(name, { id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

/** Op: hide or show a node and its subtree (`SceneNode.hidden`), inverting back to what it replaced (see `Prior`). */
export function createSetHiddenOp(args: NodeFlagArgs): Op {
  return flagOp('setHidden', args);
}

/** Op: lock or unlock a node and its subtree (`SceneNode.locked`), inverting back to what it replaced (see `Prior`). */
export function createSetLockedOp(args: NodeFlagArgs): Op {
  return flagOp('setLocked', args);
}

registerKitOpFactory<NodeFlagArgs>('setHidden', (args) => createSetHiddenOp(args));
registerKitOpFactory<NodeFlagArgs>('setLocked', (args) => createSetLockedOp(args));
