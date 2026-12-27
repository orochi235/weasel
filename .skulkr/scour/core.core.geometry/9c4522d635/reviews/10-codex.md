## Collapsing a group axis erases a skewed leaf's surviving extent
- where: packages/core/src/core/geometry/poseDescriptor.ts:254 (remapRotatedLeaf)
- scenario: Resize a selection to zero width while retaining its height. An unrotated 20×10 leaf with transform [1, 1, 0, 1] contributes 30 units of vertical extent before the resize, and a horizontal collapse should preserve all 30. The code sets the leaf's width to zero because it measures the x-axis before applying the existing shear. Replacing the collapsed column with the identity leaves only the leaf's 10-unit height.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/poseDescriptor.ts
- size: function
- cause: collapsed axes are identified before composing the leaf's existing transform
- confidence: sure

## Nonuniform Path-pose resize redraws rounded corners instead of stretching them
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:49 (pathPoseDescriptor.remapBounds)
- scenario: Resize a Path-posed rounded polygon twice as wide while holding its height. A rounded right-angle corner should double its horizontal reach and keep its vertical reach under the documented source-to-destination affine. The descriptor instead reapplies a circular corner with its radius multiplied by the mean scale. The same resize through geom's fitPathToRect expands the corners and stretches their curves.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts
- size: line
- cause: transformPath's default leaves corner specs editable
- confidence: sure

## Animating a Path with an implicit start leaves that start behind
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:26 (withWorldCoords)
- scenario: Build a path with new PathBuilder().lineTo(20, 0).build() and translate it vertically by 10 with the descriptor. Interpolating between those two paths at 0.25 keeps the starting origin at (0, 0) while moving the endpoint to (20, 2.5), so the line tilts. The midpoint calculation must also move the implicit start to (0, 2.5). The axes likewise omit this point, so equally translated destinations cannot be represented correctly in pose animations.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts
- size: design
- cause: animation encodes only explicit coordinates and treats a geometric origin as storage metadata
- confidence: sure

## A custom polygon-tagged rect pose is passed to the polygon hit kernel
- where: packages/core/src/core/geometry/regionHit.ts:83 (isSilhouettePose)
- scenario: Give a node the custom pose used in autoPoseDescriptor.test.ts, with kind 'polygon', x/y/width/height and vertices but no packed commands or coords. AUTO_POSE_DESCRIPTOR correctly reads its rect bounds. A lasso crossing the box then bypasses the supplied outline and passes the custom pose to polygonIntersectsPath as a PolygonPath, where the missing path buffers can throw.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/regionHit.ts
- size: line
- cause: silhouette guard trusts a discriminator that custom poses can also use
- confidence: sure

## Polygon area bounds stay cached when a query changes descriptors
- where: packages/core/src/core/geometry/regionHit.ts:96 (regionBoundsOf)
- scenario: Call hitTestLassoPolygon in centers mode with a descriptor that reads a polygon pose's geometric bounds, then query the same node with a descriptor returning its stroke-inclusive bounds for an asymmetric stroke. The second query still tests the first descriptor's center, even when the lasso only contains the new center.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/regionHit.ts
- size: line
- cause: the memo key omits the descriptor that computes the bounds
- confidence: sure

## Lasso bounds rejection drops edge contacts that the outline test includes
- where: packages/core/src/core/geometry/regionHit.ts:125 (regionTakesByBounds)
- scenario: Against a filled rectangle spanning x 0–10 and y 0–10, draw a lasso whose rightmost vertex is (0, 5), with its other vertices at (-10, 0) and (-10, 10). The outline test includes the shared point under intersect mode. The AABB rejection discards it at equality, so a snapped or grid-aligned touch can disappear.
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/regionHit.ts
- size: line
- cause: strict bounds overlap used ahead of inclusive lasso intersection
- confidence: sure

## Polygon-pose area picking ignores a custom painter's silhouette
- where: packages/core/src/core/geometry/regionHit.ts:175 (regionTakes)
- scenario: Register a custom painter for Path-posed nodes that draws and returns only the left half of the pose rectangle as its silhouette, as permitted by the path-pose painter's override contract. For a polygon pose spanning both halves, a lasso wholly in the undrawn right half still selects the node because regionTakes uses the raw pose in place of the painter's outline. An equivalent rect-posed node uses the painter's outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: pose-kind shortcut outranks the actual painter
- confidence: sure

## A marquee around the origin selects an empty derived path
- where: packages/core/src/core/geometry/regionHit.ts:134 (regionTakesByBounds)
- scenario: A derived node whose path is the intersection of disjoint rectangles draws nothing. boundsOfPath returns a zero-size box at (0, 0) for the empty result. A marquee spanning (-5, -5) to (5, 5) accepts that box as fully contained, without checking whether the path has any geometry. The corresponding outline intersection returns false.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: box containment is treated as proof of nonempty ink
- confidence: sure

## Ink extents report spurious overhang on flipped boxes
- where: packages/core/src/core/geometry/inkExtents.ts:23 (inkExtentsBetween)
- scenario: After a resize flips a box horizontally, pass the pose box { x: 100, y: 0, width: -50, height: 20 } and its measured ink box { x: 45, y: 0, width: 60, height: 20 } to the exported helper. Each side overhangs by 5. The helper returns 55 for both horizontal extents, and feeding those back to outsetBox grows the footprint from [50, 100] to [-5, 155].
- evidence: read
- severity: low
- fix: packages/core/src/core/geometry/inkExtents.ts
- size: function
- cause: signed extents are read as ordered corners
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

<!-- done: 9 findings, files read: 13 -->
