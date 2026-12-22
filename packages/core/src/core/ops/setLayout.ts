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
  getLayoutKey?(layout: LayoutStrategy<TPose>): string | undefined;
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
 * Op: give a container a different layout, inverting back to `from`. Applied
 * through a scene adapter (`adapter.setLayout`), the scene re-arranges the
 * container under the new layout in the same undo step.
 *
 * A strategy object cannot be serialized, so an op that has to survive a
 * persisted history names its layouts by registry key.
 */
export function createSetLayoutOp<TPose = unknown>(args: SetLayoutArgs<TPose>): Op {
  const { id, from, to, label, coalesceKey } = args;
  const argsForSerial = { id, from, to, label, coalesceKey };
  return {
    name: 'setLayout',
    args: argsForSerial,
    label: label ?? 'Set layout',
    coalesceKey,
    apply(adapter) {
      const a = adapter as SetLayoutAdapter<TPose>;
      const resolve = (ref: LayoutRef<TPose>) =>
        typeof ref === 'string' ? a.resolveLayout?.(ref) ?? ref : ref;
      const { held, prior } = priorFor<LayoutRef<TPose>>(
        adapter, id, from, to, (node) => (node.layout ?? null) as LayoutRef<TPose>,
        (left, right) => resolve(left) === resolve(right),
      );
      a.setLayout(id, to);
      if (!held) argsForSerial.from = prior !== null && typeof prior !== 'string' ? a.getLayoutKey?.(prior) ?? prior : prior;
      return held ? false : undefined;
    },
    invert() {
      return createSetLayoutOp<TPose>({ id, from: to, to: argsForSerial.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetLayoutArgs>('setLayout', (args) => createSetLayoutOp(args));
