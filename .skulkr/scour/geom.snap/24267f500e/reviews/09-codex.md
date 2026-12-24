## Half-turn rotation changes which rectangle corner starts the path
- where: packages/geom/src/poseRotation.ts:48 (rotatePathAbout)
- scenario: Rotate a 20×10 rect at (0, 0) by π about (10, 5). Its first corner should map to (20, 10), but transformPath normalizes the half-turned rect back to positive extents and rectCorners starts it at (0, 0). As an animated rotation crosses the axis-aligned branch, the start and traversal phase of the equivalent polygon jump to the opposite corner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rectangle normalization discards authored corner order before polygon conversion
- confidence: sure

## A bounded target can disappear from a valid combination when it ranks first
- where: packages/geom/src/snap/resolve.ts:279 (search)
- scenario: With one probe at the origin, identity pixel metric and raw delta (11,1), give two targets 5 px reach: the segment from (0,0) to (10,0) and the guide x=8. The segment enters the pool first because its endpoint is sqrt(2) px away and the guide is 3 px away. Its standalone trial at (11,0) fails the span check, so search never extends it with the guide. The guide alone wins at (8,1), even though (8,0) meets both in reach and pins two axes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: search prunes an out-of-span prefix before later constraints can bring it inside
- confidence: sure

## Perspective and orthographic 3D snapping rank points on a locus by world distance
- where: packages/geom/src/snap/screenMetric.ts:35 (linearPartAt)
- scenario: The kernel3d session supplies a projection from three world coordinates to two pixels, so the metric always falls back to world units. For an orthographic screen map (x,y,z)→(x,y), a raw delta (8,0,0) and a candidate edge along (1,0,1) through the origin project to (4,0,4) under the current solve. With 3 px reach it misses, even though (8,0,8) is on the same edge at zero screen distance.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: design
- cause: screen metric requires a square full-rank Jacobian in ambient space
- confidence: sure

## Translating a small closed path far from zero merges distinct quadrant targets
- where: packages/geom/src/snap/quadrants.ts:65 (quadrantPoints)
- scenario: For a unit square at (1000000000,1000000000), the deduplication radius is just over one world unit. Adjacent edge midpoints are sqrt(0.5) apart, so distinct compass points are suppressed. The same square at zero yields four targets. RectPath stores these coordinates directly, and origin-relative polygon coordinates also preserve a square of this size there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate threshold scales with absolute position
- confidence: sure

## A point snap can lose a compatible required guide when it ties on distance
- where: packages/geom/src/snap/resolve.ts:281 (search)
- scenario: From (0,0) with a free 2D move, offer a target point at (2,0) with order 0 and a required target guide x=2 with order 1 for the same probe. Both move it 2 px. The point is visited first and ends recursion because its dimension is zero. The guide is visited later and cannot revisit the point. The result reports one pinned dimension and only the guide, although the point and the required guide can coexist and pin both dimensions. Swapping their orders yields both members.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: search stops at zero dimensions even when a missing required member could join without reducing dimension
- confidence: sure

## Files read

packages/geom/src/portCurve.ts
packages/geom/src/portCurve2.ts
packages/geom/src/poseFrame.ts
packages/geom/src/poseRotation.ts
packages/geom/src/pxExtent.ts
packages/geom/src/resolvedFill.ts
packages/geom/src/scalar.ts
packages/geom/src/screenBand.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts

<!-- done: 5 findings, files read: 13 -->
