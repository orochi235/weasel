## RECT_POSE_DESCRIPTOR.axes drops `transform` from animation while `lerp` interpolates it
- where: packages/core/src/core/geometry/poseDescriptor.ts:150 (RECT_POSE_DESCRIPTOR.axes)
- scenario: animate a rect pose from `transform: [1, 0.5, 0, 1]` (skewed) to an unskewed pose through the axes path (the animator's flat-number route). `from` spreads `like` and `add` spreads `p`, so every frame carries one end's `transform` unchanged, and the skew jumps at one end instead of easing. `lerp` on the same descriptor interpolates the linear part (lines 133-140), so the two animation routes answer differently for the same pair of poses. AUTO_POSE_DESCRIPTOR and ROTATED_POSE_DESCRIPTOR share this `axes`.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: transform not among the axes
- confidence: likely

## poseOutline reads rotation off raw pose fields while regionBoundsOf reads it through the descriptor
- where: packages/core/src/core/geometry/regionHit.ts:101 (poseOutline)
- scenario: a custom descriptor whose `getRotation` reads a field other than `rotation` (any pose type only its descriptor can read). `regionBoundsOf` → `visualBoundsViaDescriptor` → `framedBounds` uses `getRotation`, so `b` is the rotated box's AABB. `poseOutline` checks `poseFrameOf(pose)`, which sees no `rotation`, and falls back to `b`. The outline becomes the whole AABB, so a marquee or lasso that only touches the empty corners of that AABB takes the node in `intersect` mode. It should use the turned box, as it does for a pose with a `rotation` field. Only reached when no painter silhouette exists.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/regionHit.ts, packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: frame read two ways (descriptor vs poseFrameOf)
- confidence: likely

## booleanOfPaths('subtract', []) throws
- where: packages/core/src/core/geometry/booleanOfPaths.ts:19 (booleanOfPaths)
- scenario: with an empty `paths`, union, intersect and exclude return an empty path, but subtract passes `paths[0]!` (undefined) into `pathSubtract`, which throws. That can happen if a boolean group's children are all deleted.
- evidence: read
- severity: low
- size: line
- cause: unguarded `paths[0]!`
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
