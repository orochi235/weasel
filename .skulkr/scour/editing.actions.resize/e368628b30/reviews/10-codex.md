## A snap teardown exception leaves the resize preview installed
- where: packages/editing/src/actions/resize/action.ts:85 (createResizeAction)
- scenario: After a resize has installed a preview, a host-provided snap session throws from end() on release or cancel → closeRun is skipped, so the scene keeps the override and the constraints and lifecycle miss their settlement callbacks. The resize should release its overrides and settle even when snap teardown throws.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unguarded snap teardown before preview cleanup
- confidence: sure

## A throwing custom commit is reported as a successful resize
- where: packages/editing/src/actions/resize/action.ts:71 (createResizeAction)
- scenario: A custom commit callback throws before saving the new poses, for example when its store rejects a write → onSettled and onRunEnd still receive committed=true. They should receive false when the commit throws before landing.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: success flag set before the commit callback
- confidence: sure

## A grouped rotated rectangle resizes against a different edge from its visible handle
- where: packages/editing/src/actions/resize/capture.ts:130 (captureBox)
- scenario: Group a 100×20 rectangle rotated by 90°, then drag the group's right handle 20 units right → the drag scales around the leaf's unrotated 100-unit width, so the visible 20-unit width grows by only 4 units and its left edge drifts. The visible group box should grow by 20 and keep its left edge fixed.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: group bounds taken from unrotated leaves
- confidence: sure

## Shared resize calls a custom rotation reader with a fabricated pose
- where: packages/editing/src/actions/resize/capture.ts:140 (captureBox)
- scenario: A host supplies a PoseDescriptor for poses with nested orientation, using getRotation(p) => p.orientation.angle. Select two of its nodes and start a resize → captureBox calls getRotation on a plain union rectangle and throws. The shared AABB already has zero rotation and should not go through a per-pose rotation reader.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: rotation lookup guarded by group path instead of lone target
- confidence: sure

## A degenerate rectangle cannot be widened after a resize collapses it
- where: packages/editing/src/actions/resize/frame.ts:61 (leafPose)
- scenario: Resize a plain rectangle exactly to width zero and release, then drag its width out again → the default descriptor's remap multiplies the stored zero width by extentScale(0, requestedWidth), which is 1. The width stays zero even though the proposed box grew.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: affine remap cannot expand a collapsed source axis
- confidence: sure

## A stroked resize handle jumps by the stroke width when the drag flips its axis
- where: packages/editing/src/actions/resize/frame.ts:188 (nextFrame)
- scenario: On an unrotated rectangle spanning x=0 to x=100 with a centered 10-unit stroke, drag the right ink handle from x=105 to x=-1. The pose width becomes -6 and its moving ink edge becomes x=-11. The handle should follow the pointer. When the pose flips, the stroke offset should switch sides in the conversion from the drawn box to the pose box.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unsigned pointer-to-pose offset reused across a flip
- confidence: sure

## A custom geometry projection receives a different destination pose from the one committed
- where: packages/editing/src/actions/resize/commit.ts:27 (projectedGeometry)
- scenario: A host projection bakes resized geometry into coordinates relative to change.to.x. Flip a pose from x=0 and width=100 to a preview at x=0 and width=-20 → the projection receives x=0, but the pose committed beside its data starts at x=-20 with width=20. The projection contract describes the destination as the stored pose, so the baked geometry can land offset from it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: destination normalized after the geometry callback
- confidence: sure

## Aspect minimum enforcement can reverse an already flipped free axis
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:51 (clampToMinSizeKeepingAspect)
- scenario: A rectangle starts at width -100 and height 100 with minSize.width=50. Shift-drag its bottom edge exactly to the top edge → edgeAspect produces width -0, then the minimum clamp treats that width as positive and grows it to +50. It should grow to -50 about the same center and preserve the existing flip on the free axis.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: collapsed free-axis sign read from the proposal instead of the origin
- confidence: sure

## An exception during resize startup skips cleanup after opening the snap session
- where: packages/editing/src/actions/resize/action.ts:53 (createResizeAction)
- scenario: A host registers onRunStart and throws from it after installing its own gesture state → the snap session and the pose hold have already been acquired, but start throws before returning the handle that closes them. The partially started run should release its resources and fire onRunEnd(false).
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: startup acquires resources before an unguarded callback
- confidence: sure

## Transform Again records the resize before output-grid rounding
- where: packages/editing/src/actions/resize/action.ts:77 (createResizeAction)
- scenario: With a unit output grid, grow a 10-unit-wide rectangle to a proposed width of 10.6, which previews and commits as 11. Select a 100-unit-wide rectangle and invoke Transform Again → it grows to 106, using the proposed factor 1.06. Repeating the committed resize should apply the factor 1.1 and grow it to 110.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: design
- cause: repeat memory reads the proposal before the stored preview is quantized
- confidence: sure

## Constraint context bypasses the node's bounds descriptor for rect-shaped poses
- where: packages/editing/src/actions/resize/ruleBounds.ts:8 (boundsForRules)
- scenario: A host stores a center-positioned pose with numeric x and y and uses a descriptor to report its top-left bounds. For a pose centered at (50,50) with size 100×100, the actual resize box starts at (0,0), but a constraint reads (50,50) from ctx.origin and receives proposals starting at (0,0). A constraint restoring the original left edge shifts the shape right by 50.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: structural pose check bypasses authoritative geometry
- confidence: sure

## The resize action documents a point-snap option on the wrong dependency
- where: packages/editing/src/actions/resize/action.ts:26 (createResizeAction)
- scenario: A host follows the action's documentation and tries to supply resize point snaps through resizePolicy → ResizePolicy has no point-snap field and resize reads snapping exclusively from deps.snap. The action's description should direct hosts to the snap dependency.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/replay.ts
- size: line
- cause: stale resize policy documentation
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

<!-- done: 12 findings, files read: 14 -->
