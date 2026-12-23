import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import { liveAxes } from './poseTarget';
import { createTarget, type Target } from '@weasel-js/animator';

/** What {@link createWrittenPoseTarget} takes. */
export interface WrittenPoseTargetOptions<TPose> {
  /** The pose the store holds for the node, or undefined once the node is gone. */
  read(): TPose | undefined;
  /** Writes the node's pose to the store. */
  write(pose: TPose): void;
  /** Supplies the pose's axes, as for `createPoseTarget`. */
  descriptor?: PoseDescriptor<TPose>;
  /** Called each time the node comes to rest after moving. */
  onRest?(): void;
}

/**
 * A {@link Target} over a pose whose store holds one value and has no overrides table to show a
 * moving pose through: an array in React state, a plain record. While the node moves, the
 * committed pose is kept here and the store is written the pose on screen each frame; at rest
 * the store holds the committed pose again.
 *
 * Something else writing the store mid-flight is not seen, and the next frame writes over it. A node
 * deleted from the store is left out of it: nothing is written until `read` answers a pose again.
 * Null for a node the store does not hold, or a pose with no axes.
 */
export function createWrittenPoseTarget<TPose>(opts: WrittenPoseTargetOptions<TPose>): Target<TPose> | null {
  const first = opts.read();
  if (first === undefined) return null;
  /** The pose last committed, which a node gone from the store goes on answering with. */
  let last: TPose = first;
  /** Whether `last` is apart from the store's pose: the node is moving, and the store holds the pose on screen. */
  let kept = false;
  /** Whether it has moved since it last came to rest. */
  let moved = false;
  /** Whether the store still holds the node, taking up its pose where the store has the say. Asked ahead of every
   *  write, which would put a deleted node back. */
  const held = (): boolean => {
    const stored = opts.read();
    // Put back in the store, the node is where it was put, not where a move was taking it.
    if (stored === undefined) kept = false;
    else if (!kept) last = stored;
    return stored !== undefined;
  };
  const get = (): TPose => {
    held();
    return last;
  };
  const axes = liveAxes(opts.descriptor, get);
  if (!axes) return null;
  const target: Target<TPose> = createTarget<TPose>({
    axes,
    get,
    set(pose) {
      if (!held()) return;
      last = pose;
      kept = target.active;
      if (kept) moved = true;
      else opts.write(pose);
    },
    show(pose) {
      if (target.active) {
        moved = true;
        if (!held()) return;
        kept = true;
        opts.write(pose);
        return;
      }
      if (kept && held()) opts.write(last);
      kept = false;
      if (!moved) return;
      moved = false;
      opts.onRest?.();
    },
  });
  return target;
}
