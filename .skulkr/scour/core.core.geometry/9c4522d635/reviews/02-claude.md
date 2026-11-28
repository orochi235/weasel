## RECT_POSE_DESCRIPTOR.axes drops `transform`, so an animated skew/flip jumps while `lerp` interpolates it
- where: packages/core/src/core/geometry/poseDescriptor.ts:139 (RECT_POSE_DESCRIPTOR.axes)
- scenario: animate a rect pose from `{x,y,w,h}` to the same box with `transform: [1, 0, 0.5, 1]` (or between two different skews) through `scenePoseTarget`/`createPoseTarget`. The animator moves only the five axes (`x,y,width,height,rotation`); `from` spreads `like`, and `liveAxes` (`animation/poseTarget.ts:47`) re-reads `like` from `get()`, which is the destination already committed at start — so every frame wears the destination's `transform` and the skew snaps on at frame one. `RECT_POSE_DESCRIPTOR.lerp` answers the same question the other way, interpolating the linear part (lines 128-135). Two answers to "how a pose's transform moves between two poses"; the axes path should carry the four `transform` entries (identity when absent) as `lerp` does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: axes omit the transform channel lerp handles
- confidence: likely

## booleanOfPaths 'subtract' with a single operand subtracts an empty union, and with none reads `paths[0]` undefined
- where: packages/core/src/core/geometry/booleanOfPaths.ts:18 (booleanOfPaths)
- scenario: a boolean group set to `subtract` holding one child (e.g. after the other was deleted or ungrouped out) → `pathUnion()` with no arguments as the front, then `pathSubtract(paths[0], <empty>)`; with zero children `pathSubtract(undefined, …)` throws. The other three ops accept any count; subtract should return the lone operand (as a polygon) for one and the empty result for none.
- evidence: read
- severity: low
- size: line
- cause: no guard for fewer than two operands
- confidence: likely

## framedBounds lets a descriptor's `getRotation() === 0` be overridden by a `rotation` left on the bounds it returns
- where: packages/core/src/core/geometry/poseDescriptor.ts:262 (framedBounds)
- scenario: a descriptor whose `getBounds` returns an object still carrying the pose's `rotation` field but whose `getRotation` reports 0 (or reports a different angle) → when rotation is 0 and no transform, `b` is returned as is, so `axisAlignedBounds` → `poseFrameOf` reads `b.rotation` and rotates anyway; when there is a transform, `{...b, transform}` also keeps `b.rotation`. The descriptor's answer should replace the field (write `rotation` explicitly, deleting it when 0) so `visualBoundsViaDescriptor` and the chrome agree with `getRotation`.
- evidence: read
- severity: low
- size: line
- cause: spread of `b` keeps its own rotation field
- confidence: likely

## Files read
packages/core/src/core/geometry/autoPoseDescriptor.ts
packages/core/src/core/geometry/booleanOfPaths.ts
packages/core/src/core/geometry/circlePose.fixture.ts
packages/core/src/core/geometry/inkExtents.ts
packages/core/src/core/geometry/pathPoseDescriptor.ts
packages/core/src/core/geometry/poseDescriptor.ts
packages/core/src/core/geometry/rectPose.ts
packages/core/src/core/geometry/regionHit.ts
packages/core/src/core/geometry/rotatedRect.ts
packages/core/src/core/geometry/targetFrame.ts
packages/core/src/core/geometry/unionBounds.ts
packages/core/src/core/geometry/vec2.ts

<!-- done: 3 findings, files read: 12 -->
