## A zero Bézier endpoint derivative creates false tangent and perpendicular snaps
- where: packages/geom/src/snap/segmentFeatures.ts:64 (contactRoots)
- scenario: Draw toward the start of a cubic with controls (0,0), (0,0), (10,0), (10,10) from (-20,10), with an 8 px radius and tangent or perpendicular snapping enabled. The polynomial has an endpoint root because the first derivative vanishes. The curve leaves horizontally, so the diagonal from the origin is neither tangent nor perpendicular. The endpoint can still win the snap under either label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vanishing speed counted as geometric contact
- confidence: sure

## Filtering out the origin can hide a tied nearest point on the same curve
- where: packages/geom/src/snap/pathSnap.ts:267 (findPathSnaps)
- scenario: Query only nearest on M-5 0 Q0 20 5 0, with origin (-5,0), probe (0,-2), and radius 6. Both endpoints minimize distance at sqrt(29). The segment minimizer gives the first endpoint, which offer drops as the origin. The query returns no hits even though the other endpoint is an eligible nearest target.
- evidence: read
- severity: medium
- fix: packages/geom/src/nearest.ts
- size: function
- cause: origin exclusion applied after selecting a single segment minimum
- confidence: sure

## A perpendicular contact can disappear at a double root
- where: packages/geom/src/snap/segmentFeatures.ts:72 (contactRoots)
- scenario: Use the quadratic with controls (0,0), (12167,0), (24334,24334) and draw from (-17576,35489), with every coordinate divided by 256. The line from this origin meets the curve at right angles at t = 13/23. Query at that point with only perpendicular enabled. Its contact polynomial has a double root and stays positive at the rounded stationary parameter, so polynomialRoots01 returns no roots and the snap is missed.
- evidence: read
- severity: low
- fix: packages/geom/src/polyRoots.ts
- size: function
- cause: exact zero test for contacts without a sign change
- confidence: sure

## A perspective trial behind the camera can discard a reachable bounded guide
- where: packages/geom/src/snap/screenMetric.ts:96 (settle)
- scenario: Use a perspective camera projecting (x,y,z) to (100x/z,100y/z) and clipping at positive depth, with the unsnapped probe at (0,0,10). Offer the guide (8+t,2,10+2t), t in [-5,10], with 70 px reach, and a second target plane z=30 with 100 px reach. The first linear solve tries t=-5 at depth zero. The solver stops on the non-finite projection and returns the world-nearest t=-1.6, about 99 px away, so the bounded guide never enters the pool. Its visible t=10 endpoint is about 60 px away and also lies on the second target, so the two targets should be able to snap together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed perspective step ends the search without checking the visible interval
- confidence: sure

## A fallback can put a winning target's probe behind the camera
- where: packages/geom/src/snap/resolve.ts:144 (reached)
- scenario: With moves in x and z and a perspective camera looking down positive z, start probes A at (2,0,2) and B at (0,0,10). Offer a target that puts A at x=3 and an unlimited fallback that puts B at z=7. The target alone can keep A at the same screen position by adding one unit of depth. The combined move (+1,0,-3) leaves B visible but puts A behind the camera. The target remains both a winner and satisfied because both checks project A at the target-only move, despite the documented rule that a non-finite screen position is out of reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target-only reach measurement also bypasses final projection validity
- confidence: sure

## Two tolerated intersections can leave a winning member outside tolerance
- where: packages/geom/src/snap/resolve.ts:220 (extend)
- scenario: With identity projection, tolerance 1, and one probe at the origin, constrain moves to z=0 and start at (0.8,10,0). Offer that point as an ordinary target and the line x=0, z=0.8 as required. Placement shifts the line to z=0 within tolerance. The point target is tried first, and the required line joins it because the point is 0.8 from the shifted line. The point is about 1.13 from the actual line, so the result lists the required line in members and omits it from satisfied. The required line alone gives a valid result within tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tolerance applied twice to a projected locus without checking the original locus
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
