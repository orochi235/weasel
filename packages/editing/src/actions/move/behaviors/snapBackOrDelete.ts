import type { Op } from '@weasel-js/history';
import type { Path } from '@weasel-js/geom';
import type { MoveBehavior } from '@weasel-js/core/engine';
import {
  AUTO_ORIGIN_PROJECTION,
  type OriginProjection,
} from '@weasel-js/core/engine';
import { scratchKey, getScratch, setScratch } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { draggedRoots } from './draggedRoots';

const SNAPSHOTS = scratchKey<Map<string, { id: string }>>('snapBackOrDelete.snapshots');
const INDEXES = scratchKey<Map<string, number>>('snapBackOrDelete.indexes');

/**
 * Move behavior for a drag that is only meaningful near where it started:
 * release inside `radius` and every dragged node returns to its original
 * pose; release outside it and they all either spring back anyway or are
 * deleted, per `onFreeRelease`. The distance is the first outermost dragged
 * node's, measured in world. A deletion is recorded as undoable ops with paint
 * order preserved; a dragged node inside another dragged node goes with it. An Alt-drag clone released anywhere but a snap target makes
 * no copy.
 */
export function snapBackOrDelete<TPose extends { x: number; y: number } | Path>(args: {
  radius: number;
  onFreeRelease: 'snap-back' | 'delete';
  deleteLabel?: string;
}): MoveBehavior<TPose>;
/** As above, for a `TPose` with neither an `x` and `y` nor a `Path`'s outline:
 *  `origin` tells the behavior how to read the pose's origin. */
export function snapBackOrDelete<TPose>(args: {
  radius: number;
  onFreeRelease: 'snap-back' | 'delete';
  deleteLabel?: string;
  origin: OriginProjection<TPose>;
}): MoveBehavior<TPose>;
/** Snap back to the origin pose, or delete, depending on where the drag is
 *  released. */
export function snapBackOrDelete<TPose>(args: {
  radius: number;
  onFreeRelease: 'snap-back' | 'delete';
  deleteLabel?: string;
  origin?: OriginProjection<TPose>;
}): MoveBehavior<TPose> {
  const { radius, onFreeRelease, deleteLabel = 'Delete' } = args;
  const proj: OriginProjection<TPose> =
    args.origin ?? (AUTO_ORIGIN_PROJECTION as unknown as OriginProjection<TPose>);
  const r2 = radius * radius;

  return {
    clone: { onEnd: (ctx) => (ctx.snap ? undefined : null) },
    onStart(ctx) {
      // Snapshot the dragged objects + their sibling ordinals at gesture start so
      // delete can undo with paint order intact.
      const snapshots = new Map<string, { id: string }>();
      const indexes = new Map<string, number>();
      for (const id of ctx.draggedIds) {
        const obj = ctx.adapter.getNode(id) ?? { id };
        snapshots.set(id, obj);
        indexes.set(id, ctx.adapter.getChildren(ctx.adapter.getParent(id)).indexOf(id));
      }
      setScratch(ctx.scratch, SNAPSHOTS, snapshots);
      setScratch(ctx.scratch, INDEXES, indexes);
    },

    onEnd(ctx) {
      if (ctx.snap) return;
      const roots = draggedRoots(ctx);
      const id = roots[0];
      if (id === undefined) return null;
      const world = (pose: TPose): TPose => ctx.frames?.toWorld(id, pose) ?? pose;
      const o0 = proj.getOrigin(world(ctx.origin.get(id)!));
      const o1 = proj.getOrigin(world(ctx.current.get(id)!));
      const dx = o1.x - o0.x;
      const dy = o1.y - o0.y;
      const within = dx * dx + dy * dy <= r2;
      if (within) {
        return null;
      }
      if (onFreeRelease === 'delete') {
        const snapshots = getScratch(ctx.scratch, SNAPSHOTS);
        const indexes = getScratch(ctx.scratch, INDEXES);
        const indexOf = (dragged: string): number => indexes?.get(dragged) ?? -1;
        // Only roots: a delete takes its subtree. Among siblings, topmost first, so an undo, which
        // replays in reverse, restores each index in turn.
        return [...roots]
          .sort((p, q) => indexOf(q) - indexOf(p))
          .map((dragged): Op => ops.delete({
            node: snapshots?.get(dragged) ?? { id: dragged },
            label: deleteLabel,
            index: indexOf(dragged),
          }));
      }
      // `'snap-back'` — abort, same as a release inside the radius. Returning
      // `undefined` would defer to the default translate and leave the node
      // where it was dropped, which is the one thing this policy rules out.
      return null;
    },
  };
}
