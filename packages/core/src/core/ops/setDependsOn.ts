import type { Op } from './types';
import { sameDependsOn } from '../scene/dependents';
import { priorFor } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

type DependsOn = SetDependsOnArgs['from'];
type Sources = Parameters<typeof sameDependsOn>[0];

interface SetDependsOnAdapter {
  setDependsOn(id: string, dependsOn: DependsOn): void;
}

/** Arguments to {@link createSetDependsOnOp}: retarget node `id`'s derivation
 *  from the sources `from` to `to`. `undefined` is no derivation. */
export interface SetDependsOnArgs {
  id: string;
  from: readonly string[] | 'children' | undefined;
  to: readonly string[] | 'children' | undefined;
  label?: string;
  coalesceKey?: string;
}

/** Op: set what a derived node's geometry derives from, inverting back to
 *  what it replaced (see `Prior`). */
export function createSetDependsOnOp(args: SetDependsOnArgs): Op {
  const { id, to, label, coalesceKey } = args;
  const self: SetDependsOnArgs = { id, from: args.from, to, label, coalesceKey };
  return {
    name: 'setDependsOn',
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node.dependsOn as DependsOn,
        (a, b) => sameDependsOn(a as Sources, b as Sources));
      self.from = prior;
      (adapter as SetDependsOnAdapter).setDependsOn(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetDependsOnOp({ id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetDependsOnArgs>('setDependsOn', (args) => createSetDependsOnOp(args));
