import type { Op } from './types';
import type { LayoutStrategy } from '../../layout/types';
import { priorFor } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

/** A container's layout as an op names it: the strategy itself, its key in
 *  the scene's `SceneRegistry.layout`, or `null` for none. */
export type LayoutRef<TPose = unknown> = LayoutStrategy<TPose> | string | null;

interface SetLayoutAdapter<TPose> {
  setLayout(id: string, layout: LayoutRef<TPose>): void;
  /** The strategy registry key `key` names, so a keyed op can tell it is
   *  already in place. */
  resolveLayout?(key: string): LayoutStrategy<TPose> | undefined;
}

/** Arguments to {@link createSetLayoutOp}: swap container `id`'s layout
 *  `from` → `to`. */
export interface SetLayoutArgs<TPose = unknown> {
  id: string;
  from: LayoutRef<TPose>;
  to: LayoutRef<TPose>;
  label?: string;
  coalesceKey?: string;
}

/**
 * Op: give a container a different layout, inverting back to what it
 * replaced. Applied
 * through a scene adapter (`adapter.setLayout`), the scene re-arranges the
 * container under the new layout in the same undo step.
 *
 * A strategy object cannot be serialized, so an op that has to survive a
 * persisted history names its layouts by registry key.
 */
export function createSetLayoutOp<TPose = unknown>(args: SetLayoutArgs<TPose>): Op {
  const { id, to, label, coalesceKey } = args;
  const self: SetLayoutArgs<TPose> = { id, from: args.from, to, label, coalesceKey };
  return {
    name: 'setLayout',
    args: self,
    label: label ?? 'Set layout',
    coalesceKey,
    apply(adapter) {
      const a = adapter as SetLayoutAdapter<TPose>;
      // A key matches a strategy only where the adapter resolves it.
      const resolved = (ref: LayoutRef<TPose>) => (typeof ref === 'string' ? a.resolveLayout?.(ref) ?? ref : ref);
      const { prior, held } = priorFor<LayoutRef<TPose>>(adapter, id, self.from, to,
        (node) => (node.layout ?? null) as LayoutRef<TPose>, (l, r) => resolved(l) === resolved(r));
      self.from = prior;
      a.setLayout(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetLayoutOp<TPose>({ id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetLayoutArgs>('setLayout', (args) => createSetLayoutOp(args));
