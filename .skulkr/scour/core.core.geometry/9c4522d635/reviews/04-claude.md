## RECT_POSE_DESCRIPTOR.axes leaves `transform` out of the animated axes, so a skewed pose's transform snaps while `lerp` would have interpolated it
- where: packages/core/src/core/geometry/poseDescriptor.ts:144 (RECT_POSE_DESCRIPTOR.axes)
- scenario: animate a rect pose with `transform: [1, 0.5, 0, 1]` to one with `transform: [1, 0, 0, 1.5]` through `scenePoseTarget` (default descriptor RECT_POSE_DESCRIPTOR; AUTO_POSE_DESCRIPTOR forwards to it too). The animator works through `axes` (`poseTarget.ts:36`), whose five axes are x/y/width/height/rotation; `from` spreads `like`, and `liveAxes` takes `like` from the live document pose, which the target commits to the destination as the animation starts. So the skew jumps to the destination on frame one while the box glides. `RECT_POSE_DESCRIPTOR.lerp` answers the same question the other way, interpolating the four linear entries and dropping an identity midpoint. Expected: `axes` carries the transform's four entries (identity when absent) so the animation matches `lerp`.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: axes and lerp disagree on which fields animate
- confidence: likely

## poseOutline reads the frame off the raw pose, ignoring the descriptor's `getRotation`/`transform`, so a descriptor-rotated node's lasso/marquee outline is its whole rotated AABB
- where: packages/core/src/core/geometry/regionHit.ts:101 (poseOutline)
- scenario: a node whose descriptor reports a rotation through `getRotation` (or whose `getBounds` returns a box with `transform`) and which has no top-level `rotation`/`transform` field. `regionBoundsOf` → `visualBoundsViaDescriptor` → `framedBounds` honors the descriptor, so `b` is the AABB of the turned box. `poseOutline` calls `poseFrameOf(pose)` on the raw pose, finds no frame, and returns `b` itself as the outline (hitTestArea.ts:165 falls back to it when nothing paints a silhouette). An intersect marquee that touches only an empty corner of that AABB takes the node, and `centers`/`enclosed` read a shape the node does not have. Expected: the outline is `framedBounds(pose, g)` pushed through its frame, matching the bounds.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/regionHit.ts, packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: frame read two ways (raw pose vs descriptor)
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

<!-- done: 2 findings, files read: 12 -->
