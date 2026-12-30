## A rect-tagged pose cannot animate into a rotation or skew from its unframed state
- where: packages/core/src/core/geometry/autoPoseDescriptor.ts:61 (AUTO_POSE_DESCRIPTOR.axes)
- scenario: Create a pose target with AUTO for a `{kind: 'rect', x: 0, y: 0, width: 40, height: 20}` pose and animate to the same box with a quarter-turn rotation or a shear. The starting axes have just four box coordinates, so the destination reads as the same four numbers and reconstructed poses have no frame. Starting with the framed endpoint instead gets nine axes. Both directions should animate the frame, as AUTO's own lerp does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.test.ts
- size: design
- cause: rect axis layout depends on current frame values
- confidence: sure

## Clearing the last frame on a rect-tagged pose disables subsequent rotation
- where: packages/core/src/core/geometry/autoPoseDescriptor.ts:31 (isFramedRect)
- scenario: Rotate a rect-tagged pose with `rotation: Math.PI / 4` back to exactly zero. The first operation can store `rotation: 0`, but `poseFrameOf` then returns null, and the next rotate gesture skips the pose through `supportsRotation`. A pose that explicitly carries rotation should remain rotatable at zero. Clearing a skew to identity also changes which descriptor handles the rect.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.test.ts
- size: function
- cause: frame capability inferred from a nonidentity matrix
- confidence: sure

## Pose-target animations jump polygon corner radii
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:130 (pathPoseDescriptor.axes)
- scenario: Animate between two polygon poses with the same square commands and coordinates, changing one round corner radius from 5 to 15. The pose target sees identical numeric axes, and its live reconstruction copies corner metadata from the committed pose. There is no intermediate radius of 10, which the descriptor's direct lerp produces halfway through the same move.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseTarget.ts, packages/core/src/core/geometry/pathPoseDescriptor.test.ts
- size: design
- cause: corner radii omitted from the target interpolation
- confidence: sure

## A lasso that ends exactly on an outline is rejected before the outline test
- where: packages/core/src/core/geometry/regionHit.ts:123 (regionTakesByBounds)
- scenario: Lasso a filled, unstroked square spanning x=10–20 and y=10–20 with vertices (0,10), (10,15), and (0,20). The lasso touches the square at (10,15), which the edge-inclusive polygon intersection accepts. The bounds test returns false because the lasso's right edge equals the square's left edge. The marquee rect fast path also excludes exact contact.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.test.ts
- size: function
- cause: strict overlap used to reject edge-inclusive hits
- confidence: sure

## Flattening a sheared leaf changes where its local points land
- where: packages/core/src/core/geometry/poseDescriptor.ts:282 (remapRotatedLeaf)
- scenario: Resize a group to zero width while it contains an upright 10×20 leaf with residual transform `[1, 1, 0, 1]`. Relative to its center, the transformed top-left and top-right corners should land at y=-15 and y=-5. The collapsed branch drops the surviving y contribution of local x and replaces it with extra height, sending both top corners to y=-15. A silhouette or stroke attached to the top edge therefore follows a different projection from the group map.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/remapRotatedLeaf.test.ts
- size: design
- cause: collapsed branch preserves the box envelope while discarding the surviving shear
- confidence: sure

## A rotated rectangle can reject a corner returned by its own corner helper
- where: packages/core/src/core/geometry/rotatedRect.ts:63 (rotatedRectContainsPoint)
- scenario: For a box at (0,0) of size 20×10 rotated by π/2, `rotatedRectCorners` gives (15,-5) as its first corner. The inverse calculation returns a local y of roughly -6.1e-16, so the exact inclusive comparison rejects that corner. The point lies on the drawn box and should count.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/rotatedRect.test.ts
- size: function
- cause: exact boundary comparisons after a floating-point inverse rotation
- confidence: sure

## Subtracting with one operand can erase that operand
- where: packages/core/src/core/geometry/booleanOfPaths.ts:21 (booleanOfPaths)
- scenario: Call subtract with only the visible open path `M0 0 L20 0` after the front operands have been removed. The one-operand fallback runs a fill union, which yields an empty path for a line. Subtracting nothing should preserve the lone operand, as documented in the core changelog and as the one-child boolean group already does.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/booleanOfPaths.test.ts
- size: function
- cause: one-operand identity delegated to a filled-region union
- confidence: sure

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
packages/core/src/core/geometry/shapeCounts.ts
packages/core/src/core/geometry/targetFrame.ts
packages/core/src/core/geometry/unionBounds.ts
packages/core/src/core/geometry/vec2.ts

<!-- done: 7 findings, files read: 13 -->
