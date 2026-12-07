## A high-exponent corner point does not start at the frame's start
- where: packages/geom/src/paths/cornerShape.ts:81 (unitPoint)
- scenario: For k = 8 on the unit frame with start (0, 1), end (1, 0), and outer (1, 1), cornerShapePoint(k, frame, 0) returns x about 0.747 because the cosine of the floating-point π/2 is positive and raising it to 1/128 magnifies it. The start must be (0, 1).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trigonometric endpoint residue amplified by a small exponent
- confidence: sure

## Square approximation ignores the requested fit tolerance
- where: packages/geom/src/paths/cornerShape.ts:189 (cornerShapePieces)
- scenario: Pass k = 12 and tolerance = 0.000001 on a unit right-angle frame. The fixed default cutoff emits two legs through the outer corner. On the true curve the diagonal lies about 0.000169 from those legs, over 100 times the requested tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cutoff uses the default tolerance
- confidence: sure

## Interpolating a keyword corner to its numeric spelling jumps at the midpoint
- where: packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)
- scenario: Interpolate from a round corner of radius 10 to a numeric k = 1 corner of radius 30. At t = 0.49 the radius is 10 and at t = 0.5 it jumps to 30. Both spellings draw the same shape and the radius should interpolate to 20 at the midpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shape equality compares stored representations
- confidence: sure

## A shape-only corner spec makes a growing corner pop in
- where: packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)
- scenario: Interpolate from a stored round spec with radius zero to a bevel with radius 20. The corner stays sharp for the first half and then jumps to a full radius of 20. A zero-radius spec cuts nothing, so it should follow the documented sharp-to-cut behavior and grow the bevel from zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spec presence is treated as a cut even at zero radius
- confidence: sure

## An out-of-range corner index can exhaust memory
- where: packages/geom/src/paths/cornerSpec.ts:62 (withCorner)
- scenario: Pass Infinity from an unbounded numeric index or a corrupted index such as 1000000000 to withCorner on a four-anchor path. It tries to allocate null entries up to that index even when clearing a spec. Rejecting an invalid anchor index avoids the allocation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked index controls dense array growth
- confidence: sure

## Corner room subtracts the neighbors' requested trims even when their cuts are already clamped
- where: packages/geom/src/paths/corners.ts:97 (cornerFrames)
- scenario: Adjacent corners on a 100-unit square edge each request 80 and actually take 50. Keeping the neighboring cut at 50 leaves room for 50 on the queried corner, but its frame reports maxTrim = 20 even as it reports trim = 50.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: room is computed from want instead of applied trim
- confidence: sure

## Expanding another corner drops the explicit closing anchor's vertex value
- where: packages/geom/src/paths/corners.ts:254 (emitContour)
- scenario: Close a square with an explicit L back to its M followed by Z and give those two commands different vertex colors. Add a bevel on a different vertex. The decoder folds the closing line's end into the start and emitContour omits that line, so the remapped colors have no entry for the explicit closing anchor and the incoming edge inherits the opening anchor's color.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: explicit closing line is treated as an implicit close even with per-anchor data
- confidence: sure

## A rounded join can meet the outgoing curve traveling backward
- where: packages/geom/src/paths/corners.ts:280 (shapeFrame)
- scenario: Use an incoming line from (-10, 0) to (0, 0), followed by a quadratic through control (0, 1) to (2, -1). Set a round setback equal to the outgoing arc length through t = 0.5. The outgoing cut ends at (0.5, 0.25) with tangent (2, -1). Its tangent meets the incoming horizontal line at (1, 0), which lies ahead of the outgoing cut. The generated round cubic arrives parallel to (-2, 1), creating a reversal where it rejoins the curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tangent-line intersection is accepted without checking travel direction
- confidence: sure

## Two crossings between consecutive flattening samples are missed
- where: packages/geom/src/paths/crossingsAmong.ts:50 (flatten)
- scenario: Cross the quadratic x = 100t, y = 100(t - 1/32)² with a horizontal segment from (0, 0.05) to (100, 0.05). Both real crossings lie inside the first 1/16 parameter interval. Both sampled ends of that interval have y = 0.09765625 and all later samples are higher, so the pair is rejected before refinement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed-step chords and their bounds can miss interior extrema
- confidence: sure

## Nonintersecting segments can be reported as crossing
- where: packages/geom/src/paths/crossingsAmong.ts:104 (refine)
- scenario: Compare the quadratic x = 100t, y = 100t² to a horizontal line from (1, 0.1) to (2, 0.1). The first chord crosses the line at x = 1.6, but the true curve reaches that height at x ≈ 3.162, beyond the line. Refinement clamps the line parameter to its end and returns parameters with a nonzero gap, or falls back to the false chord hit. mergeRegion then uses the reported hit to cut both segments.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refinement never requires convergence to a common point
- confidence: sure

## Degenerate rectangles retain zero-length edges during cubic conversion
- where: packages/geom/src/paths/cubicContours.ts:42 (pathToCubicContours)
- scenario: Convert a rectangle with width and height zero. It returns a closed contour of four point-to-point segments. The equivalent polygon point is omitted, as required by the same function's rules for zero-length lines and lone points. A rectangle with only one zero dimension also leaks two zero-length segments into consumers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle fast path bypasses zero-length filtering
- confidence: sure

## Curvature teeth borrow a direction from off the sample even at an interior cusp
- where: packages/geom/src/paths/curvature.ts:153 (toothAt)
- scenario: Sample the cubic with controls (0, 0), (1, 1), (0, 1), (1, 0) using three teeth. At t = 0.5 the derivative vanishes and cubicCurvatureAt reports zero. The comb uses the curvature at t = 0.499 to draw a large tooth at the cusp, where the source reports no direction. The documented nudge is for endpoints.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint fallback is also applied at interior samples
- confidence: sure

## Curvature teeth disappear when a valid tangent vector is small
- where: packages/geom/src/paths/curvature.ts:153 (toothAt)
- scenario: Supply a unit-circle CurvatureSource with curvature 1 and tangents scaled by 1e-13. The tangent directions are unchanged and the API reads only direction, but combTeeth returns zero curvature and zero-length teeth because of its absolute tangent thresholds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tangent validity depends on vector magnitude
- confidence: sure

## An infinite curvature sample count makes the comb loop without a bound
- where: packages/geom/src/paths/curvature.ts:103 (sampleCount)
- scenario: Pass samplesPerSegment = Infinity to combTeeth, for example from dividing a requested sampling density by a zero spacing. Math.round and Math.max preserve Infinity, so the loop keeps appending teeth until the runtime fails. A nonfinite count needs a finite default or rejection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sample count is not checked for finiteness
- confidence: sure

## Drape highlights the gap between selected anchors on a long straight segment
- where: packages/geom/src/paths/drape.ts:201 (drapeBand)
- scenario: Select both ends of a 100-pixel straight segment with a radius of 10 pixels. Only the first and last 10 pixels are in range, but the straight segment has just two samples. Both are inside, so the band emits a single line covering the full 100 pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checking only endpoint membership misses two influence boundaries in one interval
- confidence: sure

## Curvature combs skip a closed cubic loop with one anchor
- where: packages/geom/src/paths/curvature.ts:139 (curvatureComb)
- scenario: Convert M 0 0 C 100 0 0 100 0 0 Z with pathToAnchors. Its closing cubic folds into one anchor with both handles, and anchorsToPath can draw it again. curvatureComb attempts the closing segment, but segmentEnds rejects a closed subpath of length one, so the visible curve gets no teeth.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: line
- cause: closing segment lookup excludes valid one-anchor loops
- confidence: sure

## An invalid drape sampling count loses all curved distance
- where: packages/geom/src/paths/drape.ts:88 (measureAnchorPath)
- scenario: With samples = NaN on a curved span between distinct anchors, the lengths array is empty and the sampling loop never runs. The anchors are then measured at the same distance and receive full influence even with a tiny radius. With samples = Infinity the array allocation throws immediately. A finite sampling default or explicit rejection avoids silently returning a corrupt measure.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonfinite sample counts reach the typed-array allocation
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

<!-- done: 17 findings, files read: 8 -->
