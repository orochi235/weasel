## An isolated move enlarges the bounds of drawn geometry
- where: packages/geom/src/paths/bounds.ts:36 (drawnBoundsOf)
- scenario: `M0 0 L10 0 M1000 1000` has only the first line as drawn geometry, but the final move expands its bounds to 1000 × 1000. A move-only path likewise contributes a point to boundsOfPaths despite its documented promise to skip paths that draw nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move commands counted as drawn points
- confidence: sure

## Negative-size rectangles produce inverted path bounds
- where: packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)
- scenario: `rectPath(10, 20, -5, -6)` draws the rectangle from (5,14) to (10,20), as the rectangle path distance code also recognizes. The bounds fast path returns (10,20) with negative extents, and boundsOfPaths on that rectangle alone propagates the inverted envelope.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unnormalized rectangle bounds
- confidence: sure

## A duplicate final anchor erases the endpoint heading of a nonempty run
- where: packages/geom/src/paths/arcRun.ts:110 (arcRun)
- scenario: A run through (0,0), (10,0), (10,0) returns {x:0,y:0} from headingAt(10) even though the only direction of travel at its end is rightward. The analogous leading duplicate causes headingAt(0, true) to lose the direction at the start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-length spans selected at run endpoints
- confidence: sure

## A bend across a sharp spine corner draws through points off the warp
- where: packages/geom/src/paths/bendAlongPath.ts:101 (appendBent)
- scenario: Bend a 200 × 10 strip along `M0 0 L100 0 L100 100` with the default centered baseline. Its upper edge approaches (100,-5) before the spine corner and resumes near (105,0) after it. A continuous fitted cubic sequence bridges these separated branches, so the output passes several units from both branches despite a 0.5-unit tolerance.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: continuous refit across a normal discontinuity
- confidence: sure

## Natural bend sampling can erase every lap of a closed spine
- where: packages/geom/src/paths/bendAlongPath.ts:100 (appendBent)
- scenario: Bend a horizontal line from (0,0) to (20480,0) in natural mode around a closed 10 × 10 square. The spine has length 40 and the 512-step cap places every sample one full lap apart. The samples land at or extremely near the seam, so the refit stays there and loses the square entirely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uniform sample cap aliases closed-spine laps
- confidence: sure

## Rebasing a path can move its implicit first anchor
- where: packages/geom/src/paths/builder.ts:74 (setOrigin)
- scenario: The command walker supports a leading L from the initial pen. Build `new PathBuilder().lineTo(10, 0).setOrigin(5, 0).build()`. The line starts at (5,0) after rebasing instead of retaining its original (0,0) start, because only the explicit endpoint is shifted and readers add the origin to the implicit start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: origin rebasing omits the implicit opening anchor
- confidence: sure

## An explicit zero origin is overridden by automatic origin selection
- where: packages/geom/src/paths/builder.ts:159 (build)
- scenario: `new PathBuilder().autoOrigin().moveTo(20000, 0).lineTo(20010, 0).setOrigin(0, 0).build()` stores offsets from (20005,0), even though autoOrigin is documented to apply only when no origin has been set and setOrigin measures from the supplied point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit zero and unset origin use the same state
- confidence: sure

## Outside detection skips over thin contours
- where: packages/geom/src/paths/contourSides.ts:61 (outsideSide)
- scenario: A separate 20000 × 1 rectangle has an outside on exactly one side of its top edge, but the probe jumps 2 units in each direction. Both samples are outside, so outsideSide returns null. In growRegion, if this contour is wound opposite to a larger component, the fallback uses the larger component's winding and offsets the thin rectangle inward.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: side probe scales only with edge length
- confidence: sure

## Corner offsets classify explicitly unfilled open outlines backwards
- where: packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)
- scenario: Give the middle corner of an open three-sided square a round setback of 10 and set openFill to 'none'. offsetPath treats the contour as closed, so growing by 2 should trace a convex corner with setback 12. The trace probes the still-open sharp path, gets no fill, and instead moves the anchor inward and shrinks the setback to 8.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: trace probe uses different open-fill semantics from offsetPath
- confidence: sure

## The predicted bevel moves less than the offset distance
- where: packages/geom/src/paths/cornerOffset.ts:45 (offsetCornerTraces)
- scenario: Grow a square with a setback-10 bevel at (0,0) by 2 with miter joins. The old bevel lies on x+y=10, so its offset lies on x+y=10−2√2. The trace moves the sharp vertex to (−2,−2) and uses a setback of 12, placing its bevel on x+y=8 instead. The trace misses the exact bevel and the offset loses its editable corner.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerOffset.test.ts
- size: function
- cause: circular-corner setback formula applied to a straight bevel
- confidence: sure

## A bevel is silently replaced by a round corner with the same endpoints
- where: packages/geom/src/paths/cornerRestore.ts:120 (findRun)
- scenario: Give restoreCorners the round setback-10 trace of `M0 0 L20 0 L20 20` and the result `M0 0 L10 0 L20 10 L20 20`. It accepts the straight chord as the round cut because it checks interiors only for cubics. Post-fold validation checks endpoints only, so the returned path draws a round arc several units off the original bevel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: straight trace spans are validated only at anchors
- confidence: sure

## Two intact corner cuts that meet cannot both be restored
- where: packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)
- scenario: Put setback-5 bevels on (10,0) and (10,10) in `M0 0 L10 0 L10 10 L0 10`, then expand and restore the path. Both cuts meet at (10,5). The overlap guard prevents folding them together, and folding either alone directs its reconstructed adjoining edge toward the other bevel's far endpoint. Validation then rejects the displaced cut, although both original bevels can be restored by folding them together.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: runs sharing only a cut endpoint are treated as overlapping
- confidence: sure

## One unextendable edge prevents restoration of an unrelated intact corner
- where: packages/geom/src/paths/cornerRestore.ts:259 (restoreCorners)
- scenario: Start with two separated right-angle corners on the same open contour, both fully drawn as bevels. Replace the incoming line of the first with a cubic whose polynomial ends at the bevel start but never passes through the sharp vertex, such as a vertical cubic ending at (7,0) for a trace whose vertex is (10,0). Both runs match, but extending the first fails. The rejection loop also blacklists the second trace, even though that corner still has its two original straight edges and can be restored independently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a local extension failure rejects all runs on the contour
- confidence: sure

## An implicit subpath disables corner expansion for the entire path
- where: packages/geom/src/paths/cornerSegments.ts:59 (decodeContours)
- scenario: A polygon stream `M0 0 L20 0 L20 20 Z L40 40` uses a supported drawing command after close. A valid round spec on the (20,0) anchor is ignored because decoding aborts at the later implicit subpath and resolveCorners drops all specs. The first contour's anchors and corner are unambiguous.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts, packages/geom/src/paths/cornerRestore.ts
- size: design
- cause: one implicit opening invalidates all decoded contours
- confidence: sure

## A stationary cubic can produce a backward tangent
- where: packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)
- scenario: A collinear cubic with x coordinates 0, 1, −2, 7 and y=0 travels right throughout, with derivative 3(1−4t)². At t=1/4, as sampled with four pieces by sampleContour, the endpoint fallback uses c2−p0 and returns a leftward tangent. Normal-based effects then apply that sample's displacement on the wrong side.
- evidence: read
- severity: low
- fix:
- size: function
- cause: endpoint tangent fallback used at an interior stationary point
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 15 findings, files read: 13 -->
