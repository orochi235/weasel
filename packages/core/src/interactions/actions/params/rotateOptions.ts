/** Option surface for the `rotate` action. */

import type { RotateBehavior, RotatedPose } from 'interactions/gestures/types';

/** Options for the `rotate` action. `selectionRotateBindings` threads
 *  them into the rotation handle's binding. */
export interface RotateOptions<TPose> {
  /** Behaviors are typed against the pose shape; typed `never` for a pose
   *  without a numeric `rotation`. `onMove` sees the first rotated node's
   *  turned pose, after the snap session has snapped it, and a pose or a
   *  rotation it returns sets the rotation for the whole selection. */
  behaviors?: TPose extends RotatedPose ? RotateBehavior<TPose>[] : never;
  /** History label for the committed rotation. Default `'Rotate'`. */
  rotateLabel?: string;
  /** Commit without an undo entry (`scene.untracked`), bypassing the
   *  consumer `applyOps` hook. Unset, a behavior's `defaultTransient` decides. */
  transient?: boolean;
  /** Fired when the rotation starts, with the ids it turns. */
  onRunStart?: (ids: string[]) => void;
  /** Fired once per `onRunStart`: `true` when the release was committed, the
   *  rotation's own write or a behavior's claim on it, which may write
   *  nothing (a behavior answering `[]`); `false` on cancel, a behavior
   *  abort, or no net turn. */
  onRunEnd?: (committed: boolean) => void;
  /** Multi-selection pivot mode. Default `'union'`.
   *  - `'each'`: each item rotates around its own center.
   *  - `'union'`: each item rotates around the selection's union center;
   *    item centers orbit the union center while also gaining the same
   *    rotation delta.
   *  Has no effect on single-id gestures. */
  pivot?: 'each' | 'union';
}
