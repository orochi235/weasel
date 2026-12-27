## Area selection treats custom polygon-tagged poses as packed paths
- where: packages/core/src/core/geometry/regionHit.ts:83 (isSilhouettePose)
- scenario: Use the custom `{ kind: 'polygon', x: 4, y: 6, width: 10, height: 10, vertices: [{ x: 4, y: 6 }] }` pose accepted by autoPoseDescriptor.test.ts. A lasso that overlaps its box sends the pose to the packed-path kernel, which reads missing command and coordinate buffers. Area selection should use the node's supplied outline, as it does for other custom poses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: discriminator-only path detection
- confidence: sure

## A group resize to zero width shortens an already skewed leaf's surviving line
- where: packages/core/src/core/geometry/poseDescriptor.ts:271 (remapRotatedLeaf)
- scenario: In a shared-box resize, take a 20×20 unrotated leaf with transform `[1, 1, 0, 1]` and shrink the shared box to zero width without changing height. The world affine should send the leaf's vertical offsets to `localX + localY`, making a 40-unit vertical line. The collapsed x axis loses its entire transformed column, so the output spans only 20 units. Such a skew can also be produced by an earlier shared-box stretch of a turned leaf.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapsing the bare box axis before its skew contribution is accounted for
- confidence: sure

## Auto bounds discard the rotation of tagged rectangles that drawing and picking honor
- where: packages/core/src/core/geometry/autoPoseDescriptor.ts:53 (AUTO_POSE_DESCRIPTOR.getRotation)
- scenario: Use the `{ kind: 'rect', x: 20, y: 45, width: 60, height: 10, rotation: Math.PI / 2 }` pose exercised by SceneCanvas/poseGeometry.test.ts. Point picking hits at (50,75), inside the rotated strip. A marquee around (50,75) is rejected before testing that same outline, because auto reports zero rotation and regionBoundsOf gets the original y range 45–55.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the Path discriminator overrides the rectangle's actual drawing frame
- confidence: sure

## Lasso intersection discards contacts at the bounds before testing the outline
- where: packages/core/src/core/geometry/regionHit.ts:124 (regionTakesByBounds)
- scenario: Draw a two-point lasso from (0,5) to (10,5) against a filled rectangle spanning [10,20] × [0,10]. The lasso touches the rectangle at (10,5), which the edge-inclusive polygonIntersectsPath would accept. The bounds rejection returns false because the lasso's right endpoint equals the rectangle's left edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strict marquee overlap used as the lasso's broad-phase test
- confidence: sure

## Marquee can select an empty boolean result at the origin
- where: packages/core/src/core/geometry/regionHit.ts:134 (regionTakesByBounds)
- scenario: Intersect two disjoint operands in a boolean group and query a marquee from (-5,-5) to (5,5) with groups included. The empty derived path's bounds are the zero-size sentinel at (0,0). The containment shortcut returns true and never tests the empty outline, so a marquee can select the result where it draws nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: an empty-path sentinel is indistinguishable from a drawable zero-size box to the shortcut
- confidence: sure

## Path interpolation jumps the implicit start of a segment when the backing origin changes
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:69 (pathPoseDescriptor.lerp)
- scenario: Animate the leading-L path exercised by geom's implicitStart.test.ts from its origin (5,7) to an otherwise identical path translated 10 units right. A quarter of the way through, the line's explicit endpoint has moved 2.5 units, while its implicit start is still (5,7). Halfway through, the implicit start jumps to (15,7). The two starts should interpolate along with the explicit coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: world coordinate axes omit the implicit start and lerp switches the storage origin at halfway
- confidence: sure

## Polygon area queries reuse bounds from a different pose descriptor
- where: packages/core/src/core/geometry/regionHit.ts:96 (regionBoundsOf)
- scenario: Query a polygon node with hitTestLassoPolygon, then query the same scene and pose with a descriptor whose getBounds returns a padded box with a different center. In centers mode the second query still tests the first descriptor's center. The caller can change descriptors without editing the node, and the named memo slot only keys on the node, pose and data.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: descriptor omitted from the bounds cache key
- confidence: sure

## Measuring ink extents swaps the two sides of a flipped box
- where: packages/core/src/core/geometry/inkExtents.ts:23 (inkExtentsBetween)
- scenario: Resize a box past its opposite edge so its x is 10 and width is -10. Grow it by 2 on the left and 5 on the right using outsetBox. The outer box has x 15 and width -17. Measuring those boxes with inkExtentsBetween returns zero on both sides, although their physical intervals are [0,10] and [-2,15] and the documented extents are 2 and 5.
- evidence: read
- severity: low
- fix:
- size: function
- cause: signed extents used as ordered edges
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

<!-- done: 8 findings, files read: 13 -->
