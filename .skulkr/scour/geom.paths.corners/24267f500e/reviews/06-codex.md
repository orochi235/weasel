## Large finite superellipse parameters give the wrong start and end points
- where: packages/geom/src/paths/cornerShape.ts:206 (cornerShapePoint)
- scenario: With start (0,1), end (1,0), outer (0,0), and k = -1024, both s = 0 and s = 1 return (1,1). They should return the frame's start and end respectively, even for this finite parameter.
- evidence: read
- severity: low
- size: function
- cause: the exponent overflows and zero raised to the resulting zero power evaluates to one
- confidence: sure

## Corner expansion drops zero-length segments from unrelated subpaths
- where: packages/geom/src/paths/corners.ts:283 (emitContour)
- scenario: Combine an open M(0,0) L(0,0) subpath with a separate polygon carrying a round corner. Expanding the polygon changes the first subpath to a bare M because paramAtLength returns zero at both ends of the zero-length line. A zero-length open subpath drawn with a round cap should still produce its dot after rounding a different contour.
- evidence: read
- severity: medium
- size: function
- cause: zero-length source segments and spans consumed by trims share the same skip condition
- confidence: sure

## Expanding one corner can change the colors on an untouched closing curve
- where: packages/geom/src/paths/corners.ts:281 (emitContour)
- scenario: Give a closed cubic contour different vertex colors at its opening M and its final C, which ends exactly at the M. Add a round corner on a separate contour. The closing C is still emitted, but its source becomes the opening M, so remapPerAnchor now supplies the M's color to the closing C. The distinct source color should survive on the unchanged curve.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: closing-curve folding discards the source command index before expansion
- confidence: sure

## Corner expansion moves the start of an origin-relative implicit contour to zero
- where: packages/geom/src/paths/corners.ts:202 (expand)
- scenario: A polygon has origin (100000,100000), starts with a raw L to offset (20,0), then turns with another L and carries a corner on the turn. The original implicit pen is at the origin. Expansion emits an explicit M at world (0,0) and computes the incoming trim using that distant point, producing a long unintended edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: line
- cause: the contour decoder walks world coordinates with a zero-initialized pen
- confidence: sure

## A collinear cubic that doubles back loses crossings outside its endpoint chord
- where: packages/geom/src/paths/crossingsAmong.ts:93 (flatnessOf)
- scenario: Cross the cubic with control points (0,0), (10,0), (10,0), (1,0) with the vertical line from (5,-1) to (5,1). The curve travels past x = 5 and returns, so there are two crossings. Zero perpendicular flatness replaces the entire cubic with the chord from x = 0 to x = 1, yielding none.
- evidence: read
- severity: medium
- size: function
- cause: the flatness test ignores excursions along the chord
- confidence: sure

## Flattening a shallow curve can erase two transverse crossings
- where: packages/geom/src/paths/crossingsAmong.ts:73 (split)
- scenario: Use a cubic from (0,-0.00001) to (100,-0.00001) with controls (33,0.00001) and (67,0.00001), and a line from (0,0) to (100,0). The cubic is above the line at its midpoint and below it at both ends, giving two crossings. The flatness tolerance is 0.0001, so the parallel endpoint chord is tested and both intersections are lost.
- evidence: read
- severity: low
- size: function
- cause: a chord miss terminates the search despite overlapping curve control boxes
- confidence: sure

## Exactly perpendicular short lines can be treated as parallel
- where: packages/geom/src/paths/crossingsAmong.ts:118 (linesCross)
- scenario: A horizontal line from (0,0) to (0.0000000001,0) and a vertical line from (0.00000000005,-0.00000000005) to (0.00000000005,0.00000000005) intersect at both segments' midpoints. The determinant is about 1e-20 and the absolute 1e-18 cutoff rejects the pair.
- evidence: read
- severity: low
- size: line
- cause: an absolute area threshold is used to decide parallelism
- confidence: sure

## A short nonzero handle can give a cubic the wrong endpoint tangent
- where: packages/geom/src/paths/cubicMath.ts:40 (cubicTravelAt)
- scenario: For p0 = (0,0), p1 = (0.00000001,0), p2 = (0,100), and p3 = (100,100), travel at t = 0 is exactly rightward. The relative epsilon discards the nonzero first derivative and substitutes an almost vertical second derivative. This can change which turns qualify for a corner.
- evidence: read
- severity: low
- size: function
- cause: a small nonzero derivative takes the fallback for a vanishing derivative
- confidence: sure

## Curvature comb sample validation depends on whether the path has a curved segment
- where: packages/geom/src/paths/curvature.ts:147 (curvatureComb)
- scenario: Pass samplesPerSegment: NaN and a path containing only straight segments. The call returns an empty array. The same options throw RangeError as soon as one segment has a handle, although the documented validation applies to the count itself.
- evidence: read
- severity: low
- size: function
- cause: validation runs only while emitting a curved segment's teeth
- confidence: sure

## Drape band boundaries shift when an edit adds or removes a handle
- where: packages/geom/src/paths/drape.ts:200 (drapeBand)
- scenario: Measure a straight 100-unit segment with its first anchor selected and radius 25. Then give that anchor an explicit outgoing handle at its own position, leaving the outline straight. The measured boundary remains t = 0.25, but the current branch evaluates a cubic with controls on the endpoints, drawing the boundary at x = 15.625 instead of x = 25. The same geometry and selected anchor should keep the same band.
- evidence: read
- severity: medium
- size: function
- cause: the frozen length and current position use different parameterizations when the handle representation changes
- confidence: sure

## Negative uniform scaling erases a path's corner cuts
- where: packages/geom/src/paths/cornerSpec.ts:87 (scaleCorners)
- scenario: Scale a square's coordinates uniformly by -2 about the origin and carry its 10-unit round corner through scaleCorners with the same factor. The transformed shape has twice the edge length and should keep a 20-unit round corner. The helper stores -20, which cornerAt and hasCorners treat as sharp.
- evidence: read
- severity: low
- size: line
- cause: a signed geometric scale is applied to an unsigned setback
- confidence: sure

## Stationary quadratic and cubic segments bypass keepDots
- where: packages/geom/src/paths/cubicContours.ts:96 (pathToCubicContours)
- scenario: Convert M(5,5) Q(5,5,5,5), or its cubic equivalent, with keepDots omitted. The result contains a non-line segment although the subpath draws only at (5,5), the same dot as M(5,5) L(5,5), which is omitted. With keepDots enabled the option promises a single straight segment of zero length, but the point curve remains flagged as curved.
- evidence: read
- severity: low
- size: function
- cause: only the line branch recognizes a stationary drawing command
- confidence: sure

## Independent crossings take quadratic work to deduplicate
- where: packages/geom/src/paths/crossingsAmong.ts:52 (crossingsAmong)
- scenario: Process 10,000 separated X shapes, each made of two lines, with nonoverlapping control boxes between shapes. The box sweep emits 10,000 pairs and each contains one crossing. Each accepted crossing scans every earlier output even though none came from its pair, totaling nearly 50 million comparisons for these disjoint pairs.
- evidence: read
- severity: medium
- size: function
- cause: deduplication scans the global output for a pair-local duplicate
- confidence: sure

## Lines that cross near both starts are mistaken for a shared endpoint
- where: packages/geom/src/paths/crossingsAmong.ts:51 (crossingsAmong)
- scenario: A horizontal segment from (-0.5,0) to (9999999.5,0) and a vertical one from (0,-0.5) to (0,9999999.5) cross at the origin. Their starts are distinct and half a unit from the crossing. Both parameters are 5e-8, so the shared-corner filter drops the crossing.
- evidence: read
- severity: low
- size: function
- cause: the endpoint filter checks parameter proximity without checking whether the endpoints are shared
- confidence: sure

## withCorner accepts slots that corner expansion cannot address
- where: packages/geom/src/paths/cornerSpec.ts:75 (anchorCount)
- scenario: Use a closed contour M(0,0) C(10,0,10,10,0,0) Z followed by a separate closed triangle. There are five drawing commands and four flat corner indices because the closing C folds onto its M. Setting a round corner at index 4 succeeds but no frame can read that slot. The documented setter should reject it.
- evidence: read
- severity: low
- size: function
- cause: range validation uses the vertex-color command count in place of flat corner anchor numbering
- confidence: sure

## Refinement reports crossings when the segments only pass close to one another
- where: packages/geom/src/paths/crossingsAmong.ts:145 (refine)
- scenario: Cross a horizontal line from (25,0) to (75,0) with a cubic whose x coordinates are 0, 100/3, 200/3 and 100 and whose y coordinates are -0.00001, 0.00001, 0.00001 and 0.00001. The cubic crosses y = 0 at x about 20.63, outside the line. Its chord crosses at x = 50, and that guess already has gap below the 0.0004 acceptance threshold. The code reports a crossing even though the segments never meet.
- evidence: read
- severity: low
- size: function
- cause: a loose gap threshold accepts a chord guess after Newton fails to find a root in both parameter ranges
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

<!-- done: 16 findings, files read: 8 -->
