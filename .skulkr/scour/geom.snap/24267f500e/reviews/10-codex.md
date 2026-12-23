## The public component-array port API accepts points and normals from different dimensions
- where: packages/geom/src/portCurve.ts:28 (portControls)
- scenario: Call the dimension-generic API with a 2D start and end and an axis normal from a 3D port, then reverse the connection. The 3D normal is silently truncated in the first direction, while a 3D start paired with a 2D end reads an undefined component and produces NaN controls. Mixed dimensions need to be rejected at the API boundary.
- evidence: read
- severity: low
- size: design
- cause: independent array dimensions
- confidence: sure

## Quadrant snapping merges distinct compass points after a large translation
- where: packages/geom/src/snap/quadrants.ts:64 (quadrantPoints)
- scenario: A 1-by-1 closed square at (1e9, 0) has four distinct intersections with its centerlines, each adjacent pair about 0.707 units apart. The absolute center makes the deduplication tolerance about 1 unit, so the first two opposite intersections survive and the other two disappear. A rect path, or a polygon with a local origin, preserves these coordinates and should offer all four targets.
- evidence: read
- severity: low
- size: line
- cause: deduplication tolerance scales with absolute position
- confidence: sure

## Static snapping queries an index array different from the one it reads
- where: packages/geom/src/snap/pathSnap.ts:242 (findPathSnaps)
- scenario: Implement the public PathSnapIndex with targets(kind) returning current anchors as a fresh array, ordered by an upstream hit-test cache whose accessor can refresh the order. If the first call returns anchors x=0 and x=100 and the second returns them in reverse order, a query at x=0 obtains BVH index 1 from the second array but reads x=100 from the first. The in-range anchor disappears. The index and lookup should both use the same snapshot.
- evidence: read
- severity: low
- size: function
- cause: independent target-list reads
- confidence: sure

## An in-range segment and guide fail to combine when the segment sorts first
- where: packages/geom/src/snap/resolve.ts:208 (extend)
- scenario: With a raw move (11,4), reach 8, a horizontal target spanning (0,5) to (10,5), and a vertical guide at x=9 for the same probe, the segment enters the pool at distance sqrt(2), before the guide at distance 2. The segment's branch projects onto its infinite line at (11,5), fails span validation and is discarded. The guide's branch cannot revisit the earlier segment, so it wins alone even though (9,5) satisfies both and should win by codimension.
- evidence: read
- severity: medium
- size: function
- cause: pruning a partial combination on its unbounded projection
- confidence: sure

## Clamping a face hit before enforcing the input plane drops a reachable face
- where: packages/geom/src/snap/resolve.ts:157 (liveCandidates)
- scenario: In a 3D ground-plane drag with input z=0, raw move (1,-2,0), a probe at the origin, and an orthographic view of the ground, offer a face at x=0 with directions (0,1,1) and (0,-1,1) and ranges [0,10] and [-10,10]. The unbounded intersection projects to (0,-2,0). Clamping within the face gives (0,-1,1), so the input-plane check drops the candidate even though (0,0,0) lies within both the face and the ground plane and is only sqrt(5) pixels away at unit zoom.
- evidence: read
- severity: medium
- size: design
- cause: separate projections onto the input intersection and the face span
- confidence: sure

## A required line can prevent a compatible earlier point from snapping
- where: packages/geom/src/snap/resolve.ts:267 (search)
- scenario: With raw move (1,1), offer an ordinary point at (2,0) for one probe and a required line y=0 for a second probe whose starting y is also zero. List the point candidate first so pooling visits its probe group first. The point pins both axes and the search skips its descendants, so it cannot add the required line. Starting at the line cannot visit the earlier point. The resolver lands at (1,0) although (2,0) satisfies the required line and adds a constraint.
- evidence: read
- severity: medium
- size: function
- cause: required candidates are subject to forward-only branch ordering
- confidence: sure

## The screen metric ignores the camera in a 3D ground-plane snap
- where: packages/geom/src/snap/screenMetric.ts:32 (linearPartAt)
- scenario: kernel3d's session passes a three-coordinate world point to a two-coordinate screen projection, which always trips the square-matrix guard. For a ground plane in x/z, screen mapping (2x,z), a probe at (0,0,4), and a ground target x=z, world projection lands at (2,0,2), about 4.47 pixels away. The actual screen-nearest point is (0.8,0,0.8), about 3.58 pixels away. A 4px reach misses a visible target that is within reach.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: design
- cause: invertibility required in ambient space instead of the gesture subspace
- confidence: sure

## A half turn resets a rectangle's stroke start
- where: packages/geom/src/poseRotation.ts:42 (rotatePathAbout)
- scenario: Rotate a rect at (0,0) with size 100 by 60 around its center by π, then export it through packages/lottie/src/write.ts with a stroke trimmed to its first 10%. The original path start (0,0) should move to (100,60) and the trim should run left along the bottom edge. transformPath returns a normalized rect for the half turn, and rectCorners starts at (0,0) again, so the trim runs right along the top edge.
- evidence: read
- severity: medium
- size: function
- cause: corner order reconstructed from normalized bounds
- confidence: sure

## The first intersection snap computes and deduplicates every crossing before looking near the pointer
- where: packages/geom/src/snap/pathSnap.ts:113 (createPathSnapIndex)
- scenario: Enable intersection snapping on an imported drawing with 200 horizontal and 200 vertical lines crossing in a grid. Even a probe outside the grid triggers all 40,000 crossings on its first query. pathCrossings scans the accumulated crossings for every new one, roughly 800 million comparisons in this drawing, before the BVH can return zero local targets. This blocks the interactive query and grows as the fourth power of the line count for this layout.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/pathCrossings.ts
- size: design
- cause: global crossing construction with linear duplicate detection per hit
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

<!-- done: 9 findings, files read: 13 -->
