import { writeWithRollback } from './writeWithRollback';
import type { Op } from '@weasel-js/history';
import { priorFor } from './alreadyHolds';
import { sameValue } from '../scene/posing/sameValue';

interface ArrangeAdapter {
  getNode?(id: string): { pose: unknown } | undefined;
  setPose(id: string, pose: unknown): void;
  /** Write a pose as a layout write. The scene's adapters have it. */
  setLayoutPose?(id: string, pose: unknown): void;
  /** Hear which containers' children the writes just made arrange. The scene's adapters have it. */
  noteArranged?(ids: readonly string[]): void;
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
  /** The containers `placed` leaves arranged for everything the edit did to them so far, which the scene's layouts
   *  and an arrival handler then leave as they are. */
  arranged?: readonly string[];
}

/** A short name for the set of ids `placed` writes, the same in any order. Every write the op causes is recorded under
 *  it, so a key that listed the ids would cost their number squared. */
function digestOf(placed: readonly ArrangedPose[]): string {
  let a = 0;
  let b = 0;
  for (const { id } of placed) {
    let h = 0x811c9dc5;
    let k = 0x9e3779b9;
    for (let i = 0; i < id.length; i++) {
      const c = id.charCodeAt(i);
      h = Math.imul(h ^ c, 0x01000193);
      k = Math.imul(k ^ c, 0x85ebca6b);
      k ^= k >>> 13;
    }
    // Mixed before they are added, so two sets of like ids do not add up alike.
    a = (a + Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)) >>> 0;
    b = (b + Math.imul(k ^ (k >>> 16), 0xc2b2ae35)) >>> 0;
  }
  return `${placed.length}:${a.toString(36)}:${b.toString(36)}`;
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
  const self: ArrangeArgs = {
    placed: args.placed ?? (compute ? undefined : []),
    ...(args.arranged === undefined ? {} : { arranged: args.arranged }),
  };
  return {
    name: 'arrange',
    args: self,
    label: 'Arrange',
    elideNoop: true,
    // Names what it moved, so a coalesced entry never undoes to a pose only
    // a later push wrote.
    get coalesceKey() {
      return self.placed === undefined ? undefined : `arrange:${digestOf(self.placed)}`;
    },
    apply(adapter) {
      const planned = self.placed ?? compute?.() ?? [];
      const a = adapter as ArrangeAdapter;
      const setPose = a.setLayoutPose ?? a.setPose;
      // Each placement's `from` becomes the pose this write replaced, as
      // `priorFor` answers for the other value ops, so undo restores what the
      // node held rather than a baseline another edit has since overtaken.
      let changed = false;
      const placed = writeWithRollback((onRollback) => planned.map((p) => {
        const live = a.getNode?.(p.id);
        const replaced = live?.pose;
        const { held, prior } = priorFor(adapter, p.id, p.from, p.to, (node) => node.pose, sameValue);
        if (!held) changed = true;
        if (!live || !held) {
          setPose.call(a, p.id, p.to);
          const restore = live ? replaced : prior;
          onRollback(() => setPose.call(a, p.id, restore));
        }
        return prior === p.from ? p : { ...p, from: prior };
      }));
      self.placed = placed;
      if (self.arranged !== undefined) a.noteArranged?.(self.arranged);
      return changed ? undefined : 'noop';
    },
    invert() {
      const placed = self.placed ?? [];
      return createArrangeOp({
        placed: [...placed].reverse().map((p) => ({ id: p.id, from: p.to, to: p.from })),
      });
    },
  };
}
