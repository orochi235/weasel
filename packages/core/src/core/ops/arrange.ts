import { writeWithRollback } from './writeWithRollback';
import type { Op } from './types';
import { registerKitOpFactory } from './registry';

interface ArrangeAdapter {
  getNode?(id: string): { pose: unknown } | undefined;
  setPose(id: string, pose: unknown): void;
  /** Write a pose as a layout write. The scene's adapters have it. */
  setLayoutPose?(id: string, pose: unknown): void;
}

/** One pose write an {@link createArrangeOp} made. */
export interface ArrangedPose {
  id: string;
  from: unknown;
  to: unknown;
}

/** Arguments to {@link createArrangeOp}. */
export interface ArrangeArgs {
  /** The writes to make. Absent until a computed arrangement has run once. */
  placed?: ArrangedPose[];
}

/**
 * Op: write a set of poses decided when the op first applies, not when it is
 * built. The scene appends one to an edit that moves nodes into a container,
 * and `compute` asks the container what to do with them after the rest of
 * the edit has landed. Every later apply — redo, or a rebuild from a
 * serialized history — replays the writes it recorded, so the arrangement is
 * decided once. It writes through the adapter's `setLayoutPose` where it has
 * one, else `setPose`; nothing is bound in, so a rebuilt op writes exactly as
 * the one it was serialized from.
 */
export function createArrangeOp(
  args: ArrangeArgs,
  compute?: () => ArrangedPose[],
): Op {
  const self: ArrangeArgs = { placed: args.placed ?? (compute ? undefined : []) };
  return {
    name: 'arrange',
    args: self,
    label: 'Arrange',
    elideNoop: true,
    // Names what it moved, so a coalesced entry never undoes to a pose only
    // a later push wrote.
    get coalesceKey() {
      return self.placed === undefined ? undefined : `arrange:${JSON.stringify(self.placed.map((p) => p.id).sort())}`;
    },
    apply(adapter) {
      const placed = self.placed ?? compute?.() ?? [];
      const a = adapter as ArrangeAdapter;
      const setPose = a.setLayoutPose ?? a.setPose;
      writeWithRollback((onRollback) => {
        for (const p of placed) {
          const node = a.getNode?.(p.id);
          const prior = node ? node.pose : p.from;
          setPose.call(a, p.id, p.to);
          onRollback(() => setPose.call(a, p.id, prior));
        }
      });
      self.placed = placed;
      return placed.length > 0 ? undefined : 'noop';
    },
    invert() {
      const placed = self.placed ?? [];
      return createArrangeOp({
        placed: [...placed].reverse().map((p) => ({ id: p.id, from: p.to, to: p.from })),
      });
    },
  };
}

registerKitOpFactory<ArrangeArgs>('arrange', (args) => createArrangeOp(args));
