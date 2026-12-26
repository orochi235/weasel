/** Option surface for the `resize` action. */

import type { BoundsConstraint } from 'interactions/gestures/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';

/** Options for the `resize` action: the constraints applied to the dragged
 *  bounding box, how a gesture expands a group into its leaves, and its
 *  history and lifecycle. `<SceneCanvas>` publishes them as the
 *  `resizePolicy` dep (`resizePolicyOptions`). */
export interface ResizeOptions {
  /** Constraints on the box the drag shapes: each reads and rewrites
   *  `{x,y,width,height}`, whatever the pose, and is handed that box, never a
   *  node's stored pose (a group or shared box has none). The pose descriptor
   *  comes from `<SceneCanvas poseDescriptor>`. */
  behaviors?: readonly BoundsConstraint<Bounds>[];
  /** History label for the committed resize. Default `'Resize'`. */
  resizeLabel?: string;
  /** Commit without an undo entry (`scene.untracked`), bypassing the
   *  consumer `applyOps` hook. Unset, a behavior's `defaultTransient` decides. */
  transient?: boolean;
  /** Fired when the resize starts, with the ids it writes. */
  onRunStart?: (ids: string[]) => void;
  /** Fired once per `onRunStart`: `true` when the release was committed, the
   *  resize's own write or a behavior's claim on it, which may write nothing
   *  (a behavior answering `[]`); `false` on cancel, a behavior abort, or no
   *  change. */
  onRunEnd?: (committed: boolean) => void;
  /** Expand the incoming id into leaf ids, for resizing a group: the kit
   *  resizes the union AABB of the leaves' bounds and remaps each leaf into
   *  the result. Called once at `start()`. Returning `[]` aborts the gesture
   *  cleanly. */
  expandIds?: (ids: string[]) => string[];
  /** Per-node resizability predicate. Returns `false` for nodes that should
   *  never show resize handles (and thus can't start a resize gesture). The
   *  handles hide whenever any selected node is non-resizable. Default: every
   *  node resizable. */
  resizable?: (id: string) => boolean;
  /** Give the selection a resize handle at the middle of each edge, as well
   *  as each corner: it resizes along one axis with the opposite edge pinned.
   *  A side too short on screen for one (`EDGE_HANDLE_MIN_RADII` handle
   *  radii) shows none. Read by `<SceneCanvas>` for its overlay and hit-test.
   *  Default true. */
  edgeHandles?: boolean;
}
