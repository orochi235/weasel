## The nearest snap can lose a tied contact when the other contact is the origin
- where: packages/geom/src/snap/pathSnap.ts:268 (findPathSnaps)
- scenario: Query nearest snapping on M0 0 Q50 100 100 0 from origin (0, 0), with the probe at (50, -30) and radius 60. Both endpoints are equally nearest. The segment solver keeps the first, then offer drops it because it is the origin, so the equally close endpoint (100, 0) is never offered.
- evidence: read
- severity: low
- size: function
- cause: origin exclusion applied after the nearest-point search
- confidence: sure

## A collapsed Bézier handle makes its anchor a false tangent and perpendicular target
- where: packages/geom/src/snap/segmentFeatures.ts:72 (contactRoots)
- scenario: Use the cubic M0 0 C0 0 50 0 100 100, start a line at (30, 40), and probe at (0, 0) within 8 px with tangent and perpendicular snapping enabled. Both equations have a root at t=0 because the first derivative vanishes there. The curve leaves the anchor horizontally, so the diagonal from (30, 40) is neither tangent nor perpendicular. This false contact can also suppress nearest snapping.
- evidence: read
- severity: medium
- size: function
- cause: zero derivative satisfies both equations without a direction test
- confidence: sure

## The bounded solver can certify a point on the input flat and return a point outside it
- where: packages/geom/src/snap/boundedSpan.ts:171 (nearestInSpanOf)
- scenario: Use a thin face at the origin with directions (1, 0, 0) and (1, 0.0000005, 0), restrict the second coefficient to [10, 20], and ask for a point within 0.000001 of the x axis. The basis drops the second direction's y component, so the within check sees zero miss. Reconstruction puts back that component and returns y at least 0.000005. No point in the stated bounded face meets the stated tolerance.
- evidence: read
- severity: low
- size: function
- cause: constraint check and reconstruction use different directions
- confidence: sure

## A perspective combination can be pruned before another guide brings it back into reach
- where: packages/geom/src/snap/resolve.ts:236 (extend)
- scenario: Use full 3D input, zero raw move, and a camera projecting (x,y,z) to (100x/z,100y/z) for positive z. Offer three target planes in order, each for a different probe. A constrains delta x=1 for probe (1,0,10) with reach 5 px. B constrains delta y=0 for probe (10,0,1) with unlimited reach. C constrains delta z=10 for probe (0,0,10) with unlimited reach. A alone can land at delta z=10 with zero screen displacement. A+B has its screen-distance minimum near delta z=0.1 because B's close probe dominates, moving A about 10 px. The search aborts this branch. Adding C would pin (1,0,10), put A back at zero displacement, and yield a valid rank-three combination. Starting from A+C cannot recover the skipped B.
- evidence: read
- severity: medium
- size: function
- cause: reach at a partial solve treated as a bound on descendant solves
- confidence: sure

## A perspective guide near the viewing horizon can be rejected within pixel reach
- where: packages/geom/src/snap/screenMetric.ts:89 (settle)
- scenario: With one origin probe and full 3D input, project (x,y,z) to (800x/z,800y/z) for positive z. From (0.1,0,10) snap to the depth-parallel line (0.0001,0.1,z) with reach 8.01 px. Its screen-nearest point is at z=10000.01, about 8 px away. The first linearized solve puts z near 0.01. Subsequent steps roughly double depth, so the 12-step limit only reaches about z=20, still outside 8.01 px. The world-nearest fallback at z=10 also misses the reach.
- evidence: read
- severity: medium
- size: function
- cause: fixed iteration budget after an unguarded step toward the projection pole
- confidence: likely

## A moved custom target can vanish from both its old and new positions
- where: packages/geom/src/snap/pathSnap.ts:177 (targetsIn)
- scenario: A custom PathSnapIndex supplies a center target at (10, 10). Query once to build its BVH, then update that target's mutable x to 30 while the index keeps returning the same list. A probe at (30, 10) with radius 2 misses the BVH's old box. A probe at (10, 10) gets through the BVH but fails against the current coordinates. The declared target type allows the update, and the query reads live coordinates after culling against the cached ones.
- evidence: read
- severity: low
- size: design
- cause: cached bounds rely on an undeclared immutability requirement
- confidence: sure

## Files read

packages/geom/src/snap/boundedSpan.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/minNorm.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.bench.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts
packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts

<!-- done: 6 findings, files read: 10 -->
