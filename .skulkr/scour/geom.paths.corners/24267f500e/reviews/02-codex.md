## Sampling a squircle at its start returns a point off the edge
- where: packages/geom/src/paths/cornerShape.ts:200 (cornerShapePoint)
- scenario: Use start (0,1), end (1,0), outer (1,1), k=2 and s=0. The point is approximately (0.0000000078,1) instead of (0,1), because cos(π/2) is positive in floating point. At k=5 the displacement is about 0.097 of the setback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: trigonometric endpoint residue amplified by fractional power
- confidence: sure

## Tight corner fitting tolerances still turn finite superellipses into right angles
- where: packages/geom/src/paths/cornerShape.ts:187 (cornerShapePieces)
- scenario: Use a unit square frame with k=12 and tolerance=0.000001. The fixed exponent cutoff returns two lines, but the true diagonal point is about 0.000169 setback units from that outline. The caller's tolerance should govern the cutoff.
- evidence: read
- severity: low
- fix:
- size: function
- cause: right-angle cutoff bypasses caller tolerance
- confidence: sure

## An infinite corner index makes withCorner grow an array until it fails
- where: packages/geom/src/paths/cornerSpec.ts:60 (withCorner)
- scenario: Pass Infinity as the flat anchor index, for example after a nearest-anchor search finds no candidate and leaves its sentinel in place. The padding loop keeps appending null until resource exhaustion or an invalid array length error. A nonexistent index should be handled before any padding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded padding from an unchecked index
- confidence: sure

## Corner frames report too little room when a neighbor is already clamped
- where: packages/geom/src/paths/corners.ts:84 (cornerFrames)
- scenario: Use the open polyline (0,0) → (0,10) → (100,10) → (100,110) and a corner setback of 80 on the second anchor. Its cut is clamped to 10 by the first edge. The third anchor reports maxTrim=20 because it reserves 80 for the neighbor. Giving the third anchor a setback of 50 actually produces a cut of about 38.46 with the neighbor still at 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: available room computed from requested neighbor radii
- confidence: sure

## Rounding another vertex discards the source of an explicit line back to the contour start
- where: packages/geom/src/paths/corners.ts:244 (emitContour)
- scenario: Give M0,0 L100,0 L100,100 L0,100 L0,0 Z a corner at the second anchor and distinct per-anchor colors for the initial M and final L. The decoder folds the last point onto the first, and expansion replaces the last L with Z. The last source index disappears, so remapping the colors cannot retain the explicitly drawn endpoint's color even though that anchor has no cut.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: explicit closing line handled as an implicit close
- confidence: sure

## Two cubic crossings inside one sampling interval go undetected
- where: packages/geom/src/paths/crossingsAmong.ts:25 (crossingsAmong)
- scenario: Encode y=(x−8.5)² as a degree-elevated cubic with x running linearly from 0 to 16, and cross it with the line from (8,0.1) to (9,0.1). Both true intersections lie between samples x=8 and x=9. The sampled curve bottoms out at 0.25, so the bounding-box test discards the pair.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed chord sampling can miss excursions between samples
- confidence: sure

## Chords can produce reported intersections between disjoint cubics
- where: packages/geom/src/paths/crossingsAmong.ts:86 (refine)
- scenario: Use degree-elevated parabolas y=x² on x∈[0,16] and y=x²+0.1 on x∈[0.5,16.5], each with x linear in t. Their sampled chords cross as the grids alternate, but the exact curves are disjoint. Every candidate reaches the output even when Newton fails, because refine returns either the guess or a lower-residual pair without requiring an actual intersection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refinement never rejects a nonzero residual
- confidence: sure

## The closing anchor can draw a corner but cannot get a corner frame
- where: packages/geom/src/paths/corners.ts:110 (cornerFrameAt)
- scenario: For M0,0 L100,0 L100,100 L0,100 L0,0 Z, a positive spec at flat index 4 draws the seam corner through the twin lookup. Querying cornerFrameAt(path, 4) returns null, so frame-based callers such as withCornerRadii cap a corner targeted at index 4 to zero even though withCorner at that index works.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: closing-line alias is recognized only on the spec lookup
- confidence: sure

## Zero-size rectangles produce cubic segments that polygon contours discard
- where: packages/geom/src/paths/cubicContours.ts:41 (pathToCubicContours)
- scenario: Convert a rect of width 0 and height 30. It produces four segments, including two of zero length, while its equivalent closed polygon produces only two. A 0×0 rect produces four zero-length segments instead of no contour. Consumers that expect the documented zero-length filtering receive degenerate segments.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle fast path bypasses zero-length filtering
- confidence: sure

## Scaling a curvature source's tangent changes the comb
- where: packages/geom/src/paths/curvature.ts:149 (toothAt)
- scenario: Supply a unit-circle source with curvature 1 and tangents scaled by 1e-13, such as a source that returns a finite difference using a small parameter interval. Every tooth collapses and reports curvature 0. The tangent contract says only the direction is read, so those teeth should match the same source's unit-tangent comb.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute magnitude thresholds on direction-only vectors
- confidence: sure

## A tooth at an interior cusp reports curvature from a different point
- where: packages/geom/src/paths/curvature.ts:149 (toothAt)
- scenario: Sample the cubic (u²,u³), where u=t−0.5, with three teeth. At t=0.5 cubicCurvatureAt returns 0 because there is no direction. The comb keeps the cusp position but substitutes the curvature at t=0.499, about 750, producing a spike at scale 1. The documented one-sided nudge is for endpoints.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint nudge also applied to interior samples
- confidence: sure

## An infinite comb sample request loops until resource exhaustion
- where: packages/geom/src/paths/curvature.ts:102 (sampleCount)
- scenario: Pass samplesPerSegment=Infinity, for example after calculating density from an interval of zero. The lower bound admits Infinity and combTeeth keeps evaluating and allocating teeth until the process fails. A nonfinite count should be rejected or replaced with a finite default.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sample count lower bound permits Infinity
- confidence: sure

## Drape bands bridge uncovered gaps between selected anchors
- where: packages/geom/src/paths/drape.ts:172 (drapeBand)
- scenario: Measure one straight segment from (0,0) to (100,0), select both anchors, and use radius 10. Straight segments have only endpoint samples. Both are in range, so the band covers all 100 units instead of producing separate runs over [0,10] and [90,100].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boundary detection requires sampled endpoints with opposite classifications
- confidence: sure

## A drape band draws a newly curved segment as a chord
- where: packages/geom/src/paths/drape.ts:172 (drapeBand)
- scenario: Measure a straight segment from (0,0) to (100,0), then pass a current set with the same anchors and handles at (0,100) and (100,100). Select the first anchor with radius 150. The entire segment is in range on the measured path, but the returned polyline has only its endpoints and misses the current curve's midpoint (50,75).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: output tessellation inherits the measured segment's sample count
- confidence: sure

## Zero-radius drape bands return short segments outside the radius
- where: packages/geom/src/paths/drape.ts:234 (crossing)
- scenario: Select the first anchor of a nonzero straight segment and request a band of radius zero. Only its endpoint is within the radius, but bisection returns a positive midpoint just beyond the endpoint, so the band emits a nonzero two-point run.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bisection approximates a known endpoint boundary from outside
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

<!-- done: 15 findings, files read: 8 -->
