import type { Op } from './types';
import { sameValue } from '../scene/sameValue';
import { priorFor } from './alreadyHolds';
import { registerKitOpFactory } from './registry';

interface SetPoseAdapter<TPose> {
  setPose(id: string, pose: TPose): void;
}

/** Arguments to {@link createSetPoseOp}: replace node `id`'s pose `from` → `to`. */
export interface SetPoseArgs<TPose> {
  id: string;
  from: TPose;
  to: TPose;
  label?: string;
  coalesceKey?: string;
}

/** Op: set an object's pose, inverting back to what it replaced (see `Prior`). `coalesceKey` defaults to
 *  `transform:${id}` so successive pose writes to the same node (drag-move,
 *  resize, repeated nudges) merge into one undo entry within the history's
 *  coalesce window. Pass an explicit key (or a unique one) to opt out. */
export function createSetPoseOp<TPose>(args: SetPoseArgs<TPose>): Op {
  const { id, to, label, coalesceKey = `transform:${id}` } = args;
  const self: SetPoseArgs<TPose> = { id, from: args.from, to, label, coalesceKey };
  return {
    name: 'transform',
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      // Always call setPose so consumers that inspect op behavior (tests,
      // overlays) see a consistent "this op writes (id, to)" signal, and
      // report a no-op to history when the pose is already `to`. The node is
      // the answer where it can be read: a stated `from` can be stale.
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node.pose as TPose, sameValue);
      self.from = prior;
      (adapter as SetPoseAdapter<TPose>).setPose(id, to);
      return held ? false : undefined;
    },
    invert() {
      return createSetPoseOp<TPose>({ id, from: to, to: self.from, label, coalesceKey });
    },
  };
}

registerKitOpFactory<SetPoseArgs<unknown>>('transform', (args) => createSetPoseOp(args));
