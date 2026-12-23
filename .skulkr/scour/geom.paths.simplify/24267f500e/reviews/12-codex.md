## Direction marks can point across the actual direction of a slow cubic
- where: packages/geom/src/paths/pathStructure.ts:132 (midMark)
- scenario: An imported cubic with points (0,0), (0,100), (-9.99999998,100), (10,0) travels right at its midpoint. The code discards that nonzero horizontal derivative and marks the negative-Y second derivative instead. The direction mark should point right.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: relative zero-speed threshold substitutes the turning direction for a nonzero velocity
- confidence: sure

## Retracting poise handles leaves the segment classified as a curve
- where: packages/geom/src/paths/poiseHandles.ts:107 (scaleSegmentHandles)
- scenario: Pull a poise grip to its chord midpoint. The projected factor is zero, which writes both handles at their anchor positions. The poise grip disappears, yet the segment-type toggle still sees a curve and makes it a line on the next press, with no visible change. Retraction should leave a straight segment that the next toggle can convert to a curve.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: zero scale writes endpoint controls in place of removing them
- confidence: sure

## Reach can miss crossings just beyond the selected endpoint
- where: packages/geom/src/paths/reachPath.ts:158 (crossingPieces)
- scenario: Extend M-1000 3 C334.35 -1 -1 0 0 0 in tangent mode with no external boundaries. The cubic crosses the outgoing +X ray at t=0.5, about 0.00625 units ahead of the endpoint. The roughly 1000-unit chord sets a 0.01-unit rejection radius, so the search discards the distinct crossing as endpoint contact.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: self-contact is identified by distance to the endpoint alone
- confidence: likely

## Repeats can place extra copies beyond one lap on a short closed path
- where: packages/geom/src/paths/repeatAlongPath.ts:103 (uncapped)
- scenario: Request zero-width stations with positive spacing on a closed contour of nonzero length shorter than 1e-9. The absolute fitting allowance can exceed the contour length and allocate stations more than a lap away. The closed-run clipping allowance can then treat those stations as lying inside the first lap, so they wrap and appear in addition to the stations that fit.
- evidence: read
- severity: low
- fix: packages/geom/src/track/place.ts
- size: function
- cause: absolute endpoint allowance can exceed the length of a lap
- confidence: likely

## The resampler treats an interior cusp's outgoing direction as its incoming direction
- where: packages/geom/src/paths/resamplePath.ts:231 (fitPiece)
- scenario: Resample M0 0 C10 0 10 0 0 0 with count 3. The middle station sits at the reversal of this symmetric cubic. The first piece should approach it in +X and the second should leave in -X. Both headings come back as -X because the arriving flag only affects which source segment is selected at a joint. The first fit can grow a spurious backward-facing control or subdivide near the reversal.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/arcRun.ts
- size: function
- cause: arrival-side selection stops at segment boundaries
- confidence: sure

## The tangent-constrained fitter can discard the full-rank solution
- where: packages/geom/src/paths/schneiderFit.ts:211 (solveLS)
- scenario: Fit three points with orthogonal end tangents, passes 0 and params [0, 0.001, 1]. Take the middle sample on the exact cubic with endpoints (0,0) and (10,0) and controls (0,10) and (5,0). The two normal-equation columns are orthogonal and nonzero, so the controls can be recovered independently. Their determinant is about 8e-17, however, and the rank-one formula gives the second handle almost zero length instead of 5.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: absolute determinant threshold ignores column scales
- confidence: sure

## Simplifying a straight run can erase a reversal inside the chord
- where: packages/geom/src/paths/simplifyPath.ts:154 (fitStops)
- scenario: Simplify M0 0 L10 0 L5 0 L15 0 with cornerAngle equal to pi and tolerance 0.1. Both reversals fall inside the chord, neither becomes a corner under the requested threshold, and none of the three edges is four times longer than both neighbors. The line fast path collapses the walk to 0→15, removing the backtrack and cutting arc length from 25 to 15. That changes distance-based placement and dashing even at tight tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/fitRun.ts
- size: function
- cause: distance-to-chord check omits sample order
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts

<!-- done: 7 findings, files read: 16 -->
