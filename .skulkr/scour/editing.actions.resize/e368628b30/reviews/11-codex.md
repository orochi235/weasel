## Resize commits with stale modifier state when the release position matches the last move
- where: packages/editing/src/actions/resize/action.ts:69 (createResizeAction)
- scenario: A host driving the ongoing handle supplies Shift on the last move and Shift up on commit at the same coordinates, with no intervening move. The last move's aspect-locked pose is committed even though the release context has Shift up. Constraints that read modifiers also see the previous move's state.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: release resampling only compares coordinates
- confidence: sure

## A throwing snap teardown leaves the resize overrides held
- where: packages/editing/src/actions/resize/action.ts:85 (createResizeAction)
- scenario: A host-supplied snap session throws from end after a drag with visible overrides, on either release or cancel. closeRun is skipped, leaving the scene override hold and skipping behavior and lifecycle cleanup.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: one throwing cleanup blocks the next
- confidence: sure

## A rectangle collapsed to zero cannot be widened by a later drag
- where: packages/editing/src/actions/resize/frame.ts:61 (leafPose)
- scenario: Release a bare rectangle's bottom-right handle at its left-edge x coordinate, committing width zero. Drag a corner back out horizontally. The proposed box gains positive width, but the rect descriptor remaps the old width by an extent scale of 1 for a zero source, so the stored width remains zero. The lone rectangle should take the newly proposed width.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts, packages/editing/src/actions/resize/frame.ts
- size: function
- cause: applying a relative remap to a degenerate lone box
- confidence: sure

## A stroked edge jumps away from the pointer when it crosses the pose anchor
- where: packages/editing/src/actions/resize/frame.ts:188 (nextFrame)
- scenario: Start with a rectangle at x=0, width 100, with 5 px of ink on each side. Drag its right handle from x=105 through x=5 to x=4. The moved pose width becomes -1, so outsetting swaps the ink sides, making the moving outer edge x=-6 even though the pointer is at x=4. The drawn edge jumps 10 px at the sign change and snap targets in that interval cannot line up.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: moving the pose edge before determining the signed drawn box
- confidence: sure

## A Shift resize changes the drawn aspect when a stroked shape reaches its minimum
- where: packages/editing/src/actions/resize/frame.ts:125 (rawPosesInBox)
- scenario: Shift-drag the corner of a 100 × 50 rectangle with a 10 px centered stroke and a pose minimum width of 60. Shrink until the tentative drawn box is 55 × 30. The pose box becomes 45 × 20, then the minimum code rebuilds it as 60 × 30 from the pose aspect. The visible result is 70 × 40 instead of keeping the original drawn aspect of 110:60, which would give a drawn height of about 38.18 at that width.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: function
- cause: applying the aspect floor in pose space while the drag locks ink space
- confidence: sure

## Mixed frame and descendant selections resize the frame while leaving the selected descendant behind
- where: packages/editing/src/actions/resize/capture.ts:50 (captureTargets)
- scenario: Select a writable container and a rectangle stored directly in its frame, then grow the selection horizontally. shapeSources discards the rectangle on the premise its selected ancestor carries it. Resize then treats the rectangle as held content and writes compensation to keep it at its original world position and size. A selected rectangle consequently behaves exactly like an unselected child.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/session.ts, packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/resize/held.ts, packages/editing/src/actions/resize/commit.ts
- size: design
- cause: reusing ancestor carry pruning with a transform that holds unselected contents
- confidence: sure

## Transform Again loses an aspect lock when the destination reaches a minimum
- where: packages/editing/src/actions/resize/replay.ts:43 (resizeSelectionOps)
- scenario: Shift-shrink an unstroked 100 × 50 rectangle to 50 × 25 and repeat that resize on another 100 × 50 rectangle with a minimum width of 80. Replay clamps just the width and lands at 80 × 25. The same Shift resize on that target lands at 80 × 40.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/action.ts, packages/editing/src/actions/transformAgain/transformSelection.ts, packages/core/src/interactions/actions/transform-again/memory.ts
- size: design
- cause: recording box units without the aspect mode
- confidence: sure

## A throwing resize start callback leaves an opened snap session unclosed
- where: packages/editing/src/actions/resize/action.ts:53 (createResizeAction)
- scenario: Provide a snap session with cleanup in end and a resize policy whose onRunStart throws. beginResize has already opened the snap session, and start throws before returning the handle whose onEnd would close it. The snap session and any resources it owns remain open after the dispatcher abandons the drag.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: startup acquires resources before establishing failure cleanup
- confidence: sure

## A failed custom commit is reported to the resize lifecycle as successful
- where: packages/editing/src/actions/resize/action.ts:71 (createResizeAction)
- scenario: A custom commit callback throws before storing any poses, for example when the destination rejects the update. After a drag with previews, the finally block still sends true to onRunEnd and onSettled because committed was set before invoking the callback.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: setting the committed flag before the callback succeeds
- confidence: sure

## A multi-selection calls the host pose descriptor with a fabricated pose
- where: packages/editing/src/actions/resize/capture.ts:140 (captureBox)
- scenario: A host's poses store their orientation in a nested field and its descriptor implements getRotation as p.orientation.radians. Start resizing two selected nodes. Each actual pose is valid, but captureBox passes the synthetic union rectangle to getRotation, which throws. The shared AABB has zero rotation and needs no call into the custom descriptor.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: using a host pose reader on a plain shared box
- confidence: sure

## Constraint origin and current bypass the bounds descriptor for box-shaped custom poses
- where: packages/editing/src/actions/resize/ruleBounds.ts:8 (boundsForRules)
- scenario: A custom pose stores numeric x, y, width and height and its descriptor uses an inset content rectangle as the resize bounds. The handle frame and move proposal use that content rectangle from getBounds, but the constraint's origin and current use the raw outer pose. An origin-relative constraint can jump on the first move because it compares two different rectangles.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/capture.ts, packages/editing/src/actions/resize/frame.ts
- size: function
- cause: treating field presence as proof of descriptor identity
- confidence: sure

## A group resize drops a minimum when its single written member starts flipped
- where: packages/editing/src/actions/resize/minimum.ts:35 (boxMinimum)
- scenario: A resize policy expands one selected proxy to one leaf with width -100 and minimum width 40. The shared box takes that leaf's signed width, so the minimum ratio 0.4 is multiplied by -100. The clamp ignores the resulting minimum of -40 and lets the leaf shrink below width 40.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: using signed box extents as minimum magnitudes
- confidence: sure

## Geometry projections see a destination pose different from the one committed after a mirror
- where: packages/editing/src/actions/resize/commit.ts:27 (projectedGeometry)
- scenario: A projection caches the destination bounds from change.to alongside its transformed data. On a drag from x=0, width=100 to signed width -30, it caches x=0 and width=-30. The action then commits x=-30 and width=30, leaving data that describes different bounds from the node pose. The geometry projection helper documents its to argument as the stored pose once the action lands.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: reporting the preview pose before normalization
- confidence: sure

## Files read

packages/editing/src/actions/resize/action.ts
packages/editing/src/actions/resize/aspect.ts
packages/editing/src/actions/resize/behaviors/clampMinSize.ts
packages/editing/src/actions/resize/behaviors/index.ts
packages/editing/src/actions/resize/boxFrame.ts
packages/editing/src/actions/resize/capture.ts
packages/editing/src/actions/resize/commit.ts
packages/editing/src/actions/resize/frame.ts
packages/editing/src/actions/resize/held.ts
packages/editing/src/actions/resize/index.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/ruleBounds.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 13 findings, files read: 14 -->
