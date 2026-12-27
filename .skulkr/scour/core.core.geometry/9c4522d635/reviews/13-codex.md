## Ink extents are assigned to the wrong sides of flipped boxes
- where: packages/core/src/core/geometry/inkExtents.ts:23 (inkExtentsBetween)
- scenario: A box flipped by resizing has x=20 and width=-10. Its outline extends from x=8 to x=23. Measuring that outline returns left=12 and right=13 instead of left=2 and right=3, so feeding the result back to outsetBox overgrows both sides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: signed endpoints treated as ordered edges
- confidence: sure

## Insetting through a flip cannot round-trip asymmetric ink extents
- where: packages/core/src/core/geometry/inkExtents.ts:57 (insetBox)
- scenario: An eight-unit ink box at x=0 with left=3 and right=7 insets to x=3 and width=-2, as can happen when the ink is resized narrower than the sum of its extents. Outsetting that result gives x=10 and width=-12, covering [-2,10] instead of the original [0,8]. The documented inverse breaks once the inset crosses zero.
- evidence: read
- severity: low
- fix:
- size: design
- cause: sign change loses which edge received each inset
- confidence: sure

## Animating a translated path leaves its implicit start behind
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:64 (pathPoseDescriptor.lerp)
- scenario: Build a segment with new PathBuilder().lineTo(20, 0).build(), which starts at (0,0), then translate it right by 20 via the descriptor. Translation moves the implicit start using origin. At t=0.25, lerp moves the explicit endpoint to x=25 but keeps the source start at x=0 instead of interpolating it to x=5. The axes mapping likewise omits that start, so an axis-driven translation only moves the explicit endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only packed coordinates participate in interpolation
- confidence: sure

## Stretching a corner-shaped path redraws its corners at the wrong size
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:49 (pathPoseDescriptor.remapBounds)
- scenario: Resize a Path pose with beveled diamond vertices to twice its drawn width while keeping its height. The descriptor scales the bare anchors and recalculates every bevel radius by the geometric mean of the two scales. The resulting tips differ from those of the actual stretched outline, so the drawn bounds can miss the resize target. fitPathToRect expands corners for this same nonuniform map so that the drawn bounds land on the target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing expandCorners on affine resize
- confidence: sure

## Collapsing a group axis drops part of a skewed leaf's surviving extent
- where: packages/core/src/core/geometry/poseDescriptor.ts:254 (remapRotatedLeaf)
- scenario: Scale a 10×10 unrotated leaf with transform [1,1,0,1] inside a group to zero width while keeping group height. The group's map drops x, but the leaf's world y still depends on both local axes, so its projected line should be 20 units tall. The remap sets the leaf's width to zero and discards the first column, leaving a line only 10 units tall. The shared-box resize path calls this function for skewed leaves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse is based on the unskewed axes
- confidence: sure

## Area picking treats a custom polygon discriminator as packed path data
- where: packages/core/src/core/geometry/regionHit.ts:83 (isSilhouettePose)
- scenario: Use the custom pose from autoPoseDescriptor.test.ts with kind='polygon', numeric box fields and vertices instead of packed commands. AUTO_POSE_DESCRIPTOR treats it as a box. A lasso crossing that box sends it directly to polygonIntersectsPath instead of asking for its outline. The geometry kernel then reads missing commands, so area picking throws for a pose the default descriptor accepts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: silhouette guard ignores the packed path fields
- confidence: sure

## Area picking can reuse bounds computed by a different descriptor
- where: packages/core/src/core/geometry/regionHit.ts:96 (regionBoundsOf)
- scenario: Query the same scene and polygon pose with two descriptors that give it different bounds, for example two view-specific descriptors supplying different visual padding. The second query reuses the first descriptor's box while the node, its data and its pose references stay the same. This can make center-mode selection use the wrong center.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: descriptor omitted from the memo key
- confidence: sure

## A straight lasso misses a straight path it overlaps
- where: packages/core/src/core/geometry/regionHit.ts:125 (regionTakesByBounds)
- scenario: Draw a horizontal open path from (0,10) to (100,10) and lasso along it from (20,10) to (80,10) in intersect mode. Both boxes are flat at y=10, so the strict overlap shortcut rejects the node before the closed-region intersection test can see the shared segment. The same shortcut discards a lasso that touches only the extreme edge of a filled shape, despite the lasso kernel including boundaries.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strict AABB rejection used for closed lasso intersection
- confidence: sure

## A marquee can select a path that draws nothing
- where: packages/core/src/core/geometry/regionHit.ts:134 (regionTakesByBounds)
- scenario: Subtract two identical filled shapes to produce an empty polygon path and use it as a Path pose. Its bounds are a zero-size rect at the origin. A marquee surrounding the origin returns true from the containment shortcut without asking whether the polygon draws anything. The outline intersection on that same empty polygon would return false.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds containment assumes a nonempty outline
- confidence: sure

## Tagged rect poses lose their rotation through the automatic descriptor
- where: packages/core/src/core/geometry/autoPoseDescriptor.ts:53 (AUTO_POSE_DESCRIPTOR.getRotation)
- scenario: Use the rotated kind='rect' pose from poseGeometry.test.ts, at (20,45) with size 60×10 and rotation π/2. Point picking reads the actual frame and takes (50,75). Marquee picking computes a box through framedBounds, where the automatic descriptor reports zero rotation. A small marquee around (50,75) rejects the visibly rotated shape against its unrotated box. The same automatic classification dispatches translation through translatePath, which drops the rotation that AUTO_ORIGIN_PROJECTION preserves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: framed rect poses dispatched as unframed rect paths
- confidence: sure

## Area picking tests the stored polygon instead of a visible path override
- where: packages/core/src/core/geometry/regionHit.ts:176 (regionTakes)
- scenario: Give a polygon-posed node a path override that moves its visible outline to the right. The area walk uses the override for the bounding box and offers it as the outline. A small lasso around the moved shape passes the bounds check, then regionTakes intersects the old polygon pose because it is a silhouette pose. The visible shape is missed. Enclosed mode also checks the old polygon after accepting the override's bounds.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: raw polygon pose takes priority over the effective outline
- confidence: sure

## Boolean helper promises curve preservation on operations that flatten curves
- where: packages/core/src/core/geometry/booleanOfPaths.ts:11 (booleanOfPaths)
- scenario: Union imported artwork whose curved paths together exceed 4,096 contour segments. The curve kernel declines the inputs and the polygon clipper works on flattened contours, so the surviving curves become line segments despite the helper's unconditional curve-preservation claim.
- evidence: read
- severity: low
- fix:
- size: line
- cause: API documentation omits the polygon fallback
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

<!-- done: 12 findings, files read: 13 -->
