## Superellipse sampling misses the start of steep finite corners
- where: packages/geom/src/paths/cornerShape.ts:203 (cornerShapePoint)
- scenario: Sample k=8 at s=0 in a unit frame with start=(0,1), end=(1,0), outer=(1,1) → the sampled x is about 0.747 because cos(π/2) is positive in floating point and is raised to 1/128. The function promises the start point (0,1).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fractional power magnifies endpoint rounding
- confidence: sure

## Tight corner tolerances still produce the default right-angle approximation
- where: packages/geom/src/paths/cornerShape.ts:189 (cornerShapePieces)
- scenario: Request k=12 with tolerance=1e-6 in a unit square frame → the outline turns through the square vertex even though the true corner misses it by about 0.000239 setback units. The right-angle shortcut uses the default tolerance independently of the requested tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hardcoded tolerance in exponent shortcut
- confidence: sure

## Corner capacity can be zero while the adjacent cut leaves most of the edge free
- where: packages/geom/src/paths/corners.ts:97 (cornerFrames)
- scenario: On the open polyline (0,1)→(0,0)→(100,0)→(100,100), give the second anchor a requested setback of 100 and leave the third sharp. The second cut clamps to 1 because of its incoming edge, but the third frame advertises maxTrim=0 on their shared edge. Requesting 100 at the third would draw a setback of 50 there while keeping the second cut at 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity subtracts requested neighbor setback instead of available geometry
- confidence: sure

## Cubic crossings disappear between flattening samples
- where: packages/geom/src/paths/crossingsAmong.ts:31 (crossingsAmong)
- scenario: For the quadratic y=1−(t−17/32)², x=t, elevated to cubic, intersect with a horizontal line spanning x=0 to 1 at y=1−1/2048. The true curve crosses twice, but all 17 sampled points lie below the line and the sampled bounds reject the pair.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed sampling can miss both crossings inside one interval
- confidence: sure

## A flattened crossing is emitted even if the original curves are disjoint
- where: packages/geom/src/paths/crossingsAmong.ts:42 (crossingsAmong)
- scenario: Elevate x=t, y=1−(t−17/32)² to cubic and test against a vertical segment at x=17/32 spanning y=0.9985 to 0.9995. The flattening intersects at y=1−1/1024, but the original curve has y=1 at that x. Refinement runs out of segment at its upper end and the caller still emits a crossing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refinement output has no convergence requirement
- confidence: sure

## Setting an out-of-range corner can exhaust memory
- where: packages/geom/src/paths/cornerSpec.ts:62 (withCorner)
- scenario: Pass a four-anchor path and index 1_000_000_000, even with spec=null → the setter attempts to append a billion empty slots before it compacts the result. Clearing an index that has no anchor should return promptly or reject the index.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded array padding before index validation
- confidence: sure

## An implicit subpath discards corner cuts on earlier valid contours
- where: packages/geom/src/paths/corners.ts:176 (expand)
- scenario: Pass a PolygonPath command stream `[M,L,L,Z,L]` with coordinates `[0,0,100,0,100,100,20,20]` and a bevel on anchor 1. The line after Z legally opens an implicit subpath under forEachSegment, but its presence makes decodeContours return null for the entire path. Expansion strips the bevel spec without drawing it on the first contour.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: all-or-nothing decoding rejects an implicit subpath
- confidence: sure

## A closing-line corner can survive setting its reported frame to zero
- where: packages/geom/src/paths/corners.ts:60 (contourCuts)
- scenario: Put a positive bevel on anchor 4 of `M0 0 L100 0 L100 100 L0 100 L0 0 Z`. The cut is exposed as frame index 0. Set a zero-radius spec at that reported index → cornerAt ignores it and the expansion revives the positive setback from index 4, so the corner stays beveled when its displayed radius is set to zero.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletCommands.ts, packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: collapsed seam anchors can be read from either slot but edited only through the reported slot
- confidence: sure

## Expanding a corner drops the source attribute at an unrelated explicit closing line
- where: packages/geom/src/paths/corners.ts:255 (emitContour)
- scenario: Bevel anchor 1 of `M0 0 L100 0 L100 100 L0 100 L0 0 Z`, with different per-anchor values at the initial M and final L. The final L is replaced with Z and its source index 4 disappears, so remapPerAnchor cannot carry the final L's value to the endpoint of the incoming vertical edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: explicit closing line folded into an implicit close with no endpoint attribute
- confidence: sure

## Degenerate rectangles retain zero-length cubic segments
- where: packages/geom/src/paths/cubicContours.ts:42 (pathToCubicContours)
- scenario: Convert rectPath(5, 5, 0, 0) → a closed contour with four zero-length segments is returned, although the documented conversion drops zero-length straight segments and omits a contour that is just a point. A zero-width rectangle with nonzero height likewise retains two zero-length segments.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle fast path skips degenerate segment filtering
- confidence: sure

## Curvature combs suppress teeth when an equivalent tangent vector is scaled down
- where: packages/geom/src/paths/curvature.ts:158 (toothAt)
- scenario: Give combTeeth a unit-circle source with curvature 1 and tangents equal to the usual unit tangents multiplied by 1e-13. Every tooth collapses and reports curvature 0. The source contract reads only tangent direction, so this should give the same teeth as the unit-tangent source.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute tangent magnitude thresholds
- confidence: sure

## Selecting both ends of a long straight segment fills the gap between their drape bands
- where: packages/geom/src/paths/drape.ts:201 (drapeBand)
- scenario: On one straight segment from (0,0) to (100,0), select both endpoints with radius 10. The two samples are inside, so the overlay draws the whole segment, including its midpoint 50 units from either source. The expected runs cover x=0 to 10 and x=90 to 100.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boundary search assumes equal endpoint membership means no interior transitions
- confidence: sure

## A drape band draws a chord when the measured straight segment becomes curved
- where: packages/geom/src/paths/drape.ts:192 (drapeBand)
- scenario: Measure a straight 10-unit segment and then draw its full band on the same two anchors with handles at (0,10) and (10,10). The original length table has only endpoint samples, so the overlay draws one straight chord and misses the live curve's midpoint (5,7.5).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay tessellation uses the measurement geometry's sampling density
- confidence: sure

## Measuring an empty closed subpath throws
- where: packages/geom/src/paths/drape.ts:74 (segmentControls)
- scenario: Call measureAnchorPath with anchors=[[]] and closed=[true]. Iteration enters segmentControls at i=0, treats it as a closing segment, and dereferences a.outHandle on an undefined anchor. An empty subpath has zero segments and should measure zero, as an empty open subpath does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closing-segment check accepts an empty subpath
- confidence: sure

## Files read

packages/geom/src/paths/cornerShape.ts
packages/geom/src/paths/cornerSpec.ts
packages/geom/src/paths/corners.ts
packages/geom/src/paths/crossingsAmong.ts
packages/geom/src/paths/cubicContours.ts
packages/geom/src/paths/cubicMath.ts
packages/geom/src/paths/curvature.ts
packages/geom/src/paths/drape.ts

<!-- done: 14 findings, files read: 8 -->
