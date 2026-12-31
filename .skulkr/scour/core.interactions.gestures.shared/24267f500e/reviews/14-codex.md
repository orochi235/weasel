## Default Path snapping uses the wrong corner of a flipped rectangle
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:35 (AUTO_ORIGIN_PROJECTION.getOrigin)
- scenario: A Path scene supplies a RectPath at x=103 with width=-52, an ordinary signed extent after a horizontal flip. The default scene snap origin probe reads x=103, while the explicit pathOriginProjection reads the drawn bounds' left edge at x=51. On a 10-unit grid, the two origins imply translations of -3 and -1 respectively, so the default Path probe cannot place the bounds' top-left on the intended grid point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the numeric x/y check also matches signed RectPaths
- confidence: sure

## Resize constraints receive a frozen anchor typed as mutable
- where: packages/core/src/interactions/gestures/types.ts:173 (ResizeProposed.anchor)
- scenario: A custom bounds constraint normalizes the proposed anchor by assigning to anchor.x. TypeScript accepts the write, but a drag started on a built-in corner or edge passes the table's frozen anchor through affordanceAt, captureBox and constrain, so the assignment throws. The proposal must expose the shared anchor as readonly.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutable public type for shared frozen data
- confidence: sure

## Resize constraints can return frame changes that are silently discarded
- where: packages/core/src/interactions/gestures/types.ts:181 (ResizeMoveResult.pose)
- scenario: A custom BoundsConstraint<Bounds> that keeps a selected rect axis-aligned returns the proposed pose with rotation set to zero. The result type accepts it as a pose override, but resize/frame.ts copies only x, y, width and height and reapplies the captured rotation or transform. A constraint result should describe only the extents and position it can actually change.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: design
- cause: result exposes the framed input pose as writable
- confidence: sure

## Clone behaviors accept a history option the clone action ignores
- where: packages/core/src/interactions/gestures/types.ts:353 (CloneBehavior)
- scenario: A selection tool provides a move behavior with a clone counterpart and sets defaultTransient: true on each. The clone counterpart type accepts the option, but commitClone applies its accepted ops with scene.applyBatch or applyOps and never reads the default. The clone behavior type should reject the option if the action has no transient commit path.
- evidence: read
- severity: low
- fix:
- size: design
- cause: clone inherits the transform history option
- confidence: sure

## Move release documentation promises a separate last-move pointer
- where: packages/core/src/interactions/gestures/types.ts:125 (MoveEnd.pointer)
- scenario: A behavior compares ctx.pointer with end.pointer to tell whether pointerup moved since the last pointermove. If the drag last moved at x=100 and releases at x=110, move/action.ts runs show on the release first and move/frame.ts advances ctx.pointer to x=110. Both fields then report the release. The contract should say that ctx.pointer includes the final release frame when one runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation predates release-frame evaluation
- confidence: sure

## MoveEnd.translateOps accepts unselected ancestors despite its documented filter
- where: packages/core/src/interactions/gestures/types.ts:124 (MoveEnd.translateOps)
- scenario: A move behavior forwards a container id to translateOps as part of its candidate set, relying on the documented rule that only dragged roots count. If that unselected container contains a dragged root, followingIds calls holderOf with the unfiltered input, finds the container above the root and emits translation ops for that root. The same extra id has no effect if the selection is outside the container.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/translate.ts
- size: line
- cause: ancestor lookup uses unfiltered caller ids
- confidence: sure

## Clone placement leaves its required parallax coordinate space unspecified
- where: packages/core/src/interactions/gestures/types.ts:359 (CloneEnd.copyOps)
- scenario: A clone behavior uses its current pose as an explicit copyOps pose when dropping a clone from one parallax layer into a container on another. The context gives that pose in the edited plane and copyOps describes its input only as world coordinates. placedCopyOps interprets explicit poses in the destination layer's world, so the same coordinates move the copy on screen. The contract should name the destination layer's plane so callers can convert their poses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: placement docs omit the destination plane
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 7 findings, files read: 7 -->
