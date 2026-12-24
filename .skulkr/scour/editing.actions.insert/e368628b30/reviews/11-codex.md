## A throwing release-frame behavior skips selection restoration
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: Start a draw with a selected node and a custom insert behavior that throws from onMove while calculating a release at a new position. The release frame runs before the selection-restoring try block, so the failed insert leaves the old selection cleared.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: line
- cause: release frame outside restoration block
- confidence: sure

## A centered line draws its anchor dot at the mirrored endpoint
- where: packages/editing/src/actions/insert/action.ts:112 (overlay)
- scenario: Alt-drag a line from (100, 100) to (140, 100). The line runs from (60, 100) to (140, 100), but its anchor dot appears at (60, 100). The anchor is the press at (100, 100), which insertShape already preserves in ends.start.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/action.ts
- size: line
- cause: overlay uses geometry endpoint as gesture anchor
- confidence: sure

## A stationary release ignores the release event's modifiers
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: Drag a rectangle, press Alt while the pointer stays still, then release the pointer. The dispatcher supplies Alt on the release, but the insert commits the last move's corner box. Releasing one pixel away uses Alt and commits a centered box. Shift on a line has the same discrepancy for angle snapping.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: release-frame invalidation compares only pointer position
- confidence: sure

## Insert preview copies go stale when an ancestor animates during the drag
- where: packages/editing/src/actions/insert/action.ts:70 (copiesNow)
- scenario: Draw into a container whose copiesFromPose derives its reflection transform from an animated pose. The first overlay read saves the transforms, and subsequent overlay reads keep using those transforms as the pose changes. The preview copies stay at their original locations until the destination parent ID changes, even though the renderer draws children using the current pose.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: copy transforms cached solely by parent ID
- confidence: sure

## Chained insert behaviors read two different current points in the same callback
- where: packages/editing/src/actions/insert/frame.ts:41 (shapeEndpoints)
- scenario: A first behavior rounds the current point from (43, 27) to (40, 30) without an active snap target. A second behavior sees (40, 30) in proposed.current and (43, 27) in ctx.current for the same gesture. A shared behavior that reads the gesture context applies its calculation to the pre-rounding point.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: line
- cause: current map updated only before and after the behavior chain
- confidence: sure

## The release behavior sees the press origin after a move behavior changes the start
- where: packages/editing/src/actions/insert/frame.ts:48 (shapeEndpoints)
- scenario: An insert behavior overrides the unsnapped start from (13, 13) to (10, 10) during onMove and uses ctx.origin and ctx.current in onEnd to build its replacement ops. The live shape begins at (10, 10), but the replacement begins at (13, 13). The shaped start is returned in the frame and never conveyed to the release behavior.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/commit.ts
- size: function
- cause: release context omits the behavior-shaped start
- confidence: sure

## A throwing snap teardown skips behavior settlement
- where: packages/editing/src/actions/insert/action.ts:133 (onEnd)
- scenario: A consumer's snap session throws from end during release or cancel. Its insert behavior uses onSettled to drop a temporary overlay, but that callback is skipped and the overlay remains after the dispatcher drops the gesture.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/action.ts
- size: line
- cause: sequential cleanup without exception isolation
- confidence: sure

## Files read

packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 7 findings, files read: 14 -->
