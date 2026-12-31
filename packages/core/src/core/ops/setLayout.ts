import type { Op } from '@weasel-js/history';
import type { LayoutStrategy } from '../../layout/types';
import { priorFor } from './alreadyHolds';
import type { LayoutMove } from '../scene/layout/layoutTypes';
import { sameValue } from '../scene/posing/sameValue';
import { writeWithRollback } from './writeWithRollback';

/** A container's layout as an op names it: the strategy itself, its key in
 *  the scene's `SceneRegistry.layout`, or `null` for none. */
export type LayoutRef<TPose = unknown> = LayoutStrategy<TPose> | string | null;

interface SetLayoutAdapter<TPose> {
  setLayoutWithMoves?(id: string, layout: LayoutRef<TPose>): readonly LayoutMove<TPose>[];
  setLayout(id: string, layout: LayoutRef<TPose>): void;
  /** The strategy registry key `key` names, so a keyed op can tell it is
   *  already in place. */
  resolveLayout?(key: string): LayoutStrategy<TPose> | undefined;
  getLayoutKey?(layout: LayoutStrategy<TPose>): string | undefined;
  getNode?(id: string): { pose: unknown; parent?: string | null; layout?: unknown } | undefined;
  getChildren?(parentId: string | null): readonly string[];
  setPose?(id: string, pose: unknown): void;
  /** Write a pose as a layout write. The scene's adapters have it. */
  setLayoutPose?(id: string, pose: unknown): void;
  withLayoutRestore?(restore: () => void): void;
}

/** A stored pose an arrangement moved, as it was before. */
export interface LaidOutPose {
  id: string;
  pose: unknown;
  parent?: string | null;
}

/** Arguments to {@link createSetLayoutOp}: swap container `id`'s layout
 *  `from` → `to`. */
export interface SetLayoutArgs<TPose = unknown> {
  id: string;
  from: LayoutRef<TPose>;
  to: LayoutRef<TPose>;
  label?: string;
  coalesceKey?: string;
  /** Stored poses to write back once the layout is set, where they differ: an inverse's, naming what the
   *  arrangement it undoes moved. */
  restore?: LaidOutPose[];
  /** What the apply's arrangement moved, as it was, wherever in the tree the reflow reached. Written by `apply`; what
   *  the inverse restores. A pose is put back only while its node is under the parent it was saved with. */
  moved?: LaidOutPose[];
  /** The same poses as the arrangement left them. Written by `apply`; a later apply, a redo, writes them back where
   *  they differ, since a scene replaying its history does not arrange. */
  laidOut?: LaidOutPose[];
}

/** The ids to watch while `id` is arranged through an adapter that does not report moves: it, its subtree, and its
 *  ancestors. Empty without tree reads. */
function arrangeable<TPose>(a: SetLayoutAdapter<TPose>, id: string): string[] {
  if (!a.getNode || !a.getChildren) return [];
  const out: string[] = [];
  const walk = (at: string): void => {
    out.push(at);
    for (const child of a.getChildren!(at)) walk(child);
  };
  walk(id);
  for (let at = a.getNode(id)?.parent ?? null; at !== null; at = a.getNode(at)?.parent ?? null) out.push(at);
  return out;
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
  const { id, from, to, label, coalesceKey, restore } = args;
  const argsForSerial: SetLayoutArgs<TPose> = {
    id, from, to, label, coalesceKey, ...(restore ? { restore } : {}), ...(args.moved ? { moved: args.moved } : {}),
    ...(args.laidOut ? { laidOut: args.laidOut } : {}),
  };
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
      // The arrangement is part of what the op changes. Inside an open scene
      // batch it settles after the op returns and the scene records it, so
      // nothing reads as moved here.
      const before = new Map<string, LaidOutPose>();
      if (!a.setLayoutWithMoves) {
        for (const nid of arrangeable(a, id)) {
          const node = a.getNode!(nid);
          if (node) before.set(nid, { id: nid, pose: node.pose, parent: node.parent });
        }
      }
      const setPose = a.setLayoutPose ?? a.setPose;
      const restoreLayout = (fn: () => void): void => {
        if (a.withLayoutRestore) a.withLayoutRestore(fn);
        else fn();
      };
      const holder = a.getNode?.(id);
      const replaced = holder ? (holder.layout ?? null) as LayoutRef<TPose> : prior;
      const writeBack = [...(restore ?? []), ...(argsForSerial.laidOut ?? [])];
      writeWithRollback((onRollback) => {
        if (a.setLayoutWithMoves) {
          for (const move of a.setLayoutWithMoves(id, to)) {
            if (!before.has(move.id)) {
              before.set(move.id, { id: move.id, pose: move.from, parent: a.getNode?.(move.id)?.parent });
            }
          }
        } else a.setLayout(id, to);
        const arranged = [...before.values()];
        if (!held) onRollback(() => restoreLayout(() => {
          a.setLayout(id, replaced);
          for (const entry of arranged) {
            const node = a.getNode?.(entry.id);
            if (node && !sameValue(node.pose, entry.pose)) setPose?.call(a, entry.id, entry.pose);
          }
        }));
        for (const r of writeBack) {
          const node = a.getNode?.(r.id);
          if (!setPose || (a.getNode && (!node || sameValue(node.pose, r.pose)))) continue;
          if (r.parent !== undefined && node?.parent !== undefined && r.parent !== node.parent) continue;
          const was = node?.pose;
          restoreLayout(() => setPose.call(a, r.id, r.pose));
          if (node) onRollback(() => restoreLayout(() => setPose.call(a, r.id, was)));
          if (node && !before.has(r.id)) before.set(r.id, { id: r.id, pose: was, parent: node.parent });
        }
      });
      const moved = [...before.values()].filter((b) => !sameValue(a.getNode?.(b.id)?.pose, b.pose));
      if (moved.length > 0) {
        argsForSerial.moved = moved;
        argsForSerial.laidOut = moved.map((m) => ({ id: m.id, pose: a.getNode!(m.id)?.pose, parent: m.parent }));
      } else {
        delete argsForSerial.moved;
        delete argsForSerial.laidOut;
      }
      if (!held) argsForSerial.from = prior !== null && typeof prior !== 'string' ? a.getLayoutKey?.(prior) ?? prior : prior;
      return held && moved.length === 0 ? false : undefined;
    },
    invert() {
      return createSetLayoutOp<TPose>({
        id, from: to, to: argsForSerial.from, label, coalesceKey,
        ...(argsForSerial.moved ? { restore: argsForSerial.moved } : {}),
      });
    },
  };
}
