import type { Op } from './types';
import type { LayoutStrategy } from '../../layout/types';
import { alreadyHolds } from './alreadyHolds';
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
 * Op: give a container a different layout, inverting back to `from`. Applied
 * through a scene adapter (`adapter.setLayout`), the scene re-arranges the
 * container under the new layout in the same undo step.
 *
 * A strategy object cannot be serialized, so an op that has to survive a
 * persisted history names its layouts by registry key.
 */
export function createSetLayoutOp<TPose = unknown>(args: SetLayoutArgs<TPose>): Op {
  const { id, from, to, label, coalesceKey } = args;
  return {
    name: 'setLayout',
    args: { id, from, to, label, coalesceKey },
    label: label ?? 'Set layout',
    coalesceKey,
    apply(adapter) {
      const a = adapter as SetLayoutAdapter<TPose>;
      // A key is seen in place only where the adapter resolves it.
      const want = typeof to === 'string' ? a.resolveLayout?.(to) : to;
      const held = alreadyHolds(adapter, id, (node) => want !== undefined && (node.layout ?? null) === want) ?? from === to;
      a.setLayout(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetLayoutOp<TPose>({ id, from: to, to: from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetLayoutArgs>('setLayout', (args) => createSetLayoutOp(args));
