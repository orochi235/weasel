## RECT_POSE_DESCRIPTOR animates a skew by snapping it, while its `lerp` interpolates it
- where: packages/core/src/core/geometry/poseDescriptor.ts:165 (RECT_POSE_DESCRIPTOR.axes)
- scenario: a rect pose with `transform: [1, 0, 0.5, 1]` animated through `scenePoseTarget` to the same box with no `transform`. `axes` maps only x/y/width/height/rotation, and `from` spreads `like` (via `liveAxes`, the committed pose, which `createTarget` sets to the destination as the animation starts), so the skew vanishes on the first frame instead of easing out. The descriptor's own `lerp` (line 140) interpolates the linear part between the two ends, so the same pair of poses tweens two different ways depending on which path a caller takes.
- evidence: read (poseDescriptor.ts axes/lerp; core/src/animation/poseTarget.ts liveAxes/build)
- severity: low
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: axes omit the `transform` channel that lerp covers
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

<!-- done: 1 findings, files read: 12 -->
