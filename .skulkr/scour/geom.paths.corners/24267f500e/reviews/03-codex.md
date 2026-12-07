## Sampling a finite superellipse can miss the start of the corner
- where: packages/geom/src/paths/cornerShape.ts:200 (cornerShapePoint)
- scenario: With start (0,1), end (1,0), outer (1,1), and finite k=4, sampling at s=0 produces x≈0.0094 instead of 0. Raising the residual cos(π/2) to the 1/8 power makes it large enough to produce a visible gap when sampling a large corner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fractional power amplifies endpoint trigonometric error
- confidence: sure

## Sharp finite corner shapes ignore a tighter fit tolerance
- where: packages/geom/src/paths/cornerShape.ts:189 (cornerShapePieces)
- scenario: With a unit right-angle frame, k=12 and tolerance 0.00001, the function substitutes two square edges. The true diagonal point lies roughly 0.000169 from either edge, exceeding the caller's tolerance by over an order of magnitude.
- evidence: read
- severity: low
- fix:
- size: function
- cause: square approximation uses the default tolerance
- confidence: sure

## A zero-radius corner can leave an imported closing corner rounded
- where: packages/geom/src/paths/corners.ts:60 (contourCuts)
- scenario: For M0 0 L100 0 L100 100 L0 100 L0 0 Z with a round radius of 10 stored on the final L, cornerCuts reports the cut at index 0. Setting that reported index to radius 0 makes cornerAt return null, so expansion falls back to the final L and still rounds the corner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit zero-radius spec is treated as absent before alias fallback
- confidence: sure

## Corner frames report zero available room beside a clamped neighbor
- where: packages/geom/src/paths/corners.ts:97 (cornerFrames)
- scenario: On M0 0 L1 0 L1 100 L101 100 L101 200, give index 1 a round radius of 100. It cuts just 1 unit on each edge because of the first segment. Index 2 has 99 units available on its incoming edge while preserving index 1's cut, yet its reported maxTrim is 0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: maxTrim subtracts requested neighbor radius instead of existing cut
- confidence: sure

## Two crossings near a curve extremum can disappear
- where: packages/geom/src/paths/crossingsAmong.ts:27 (crossingsAmong)
- scenario: Intersect a cubic representing x=t, y=(t−1/32)² with a horizontal line spanning x=0 to 1 at y=1/4096. It crosses at t=1/64 and 3/64, but the minimum sampled y is 1/1024, so the sampled boxes reject the pair.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed uniform flattening can miss extrema and crossing pairs
- confidence: sure

## A polyline crossing can be reported where the curves never meet
- where: packages/geom/src/paths/crossingsAmong.ts:42 (crossingsAmong)
- scenario: Intersect the cubic x=t, y=t² with a horizontal line at y=1/512 spanning x=0.025 to 0.0375. The first sample chord crosses at x=1/32, but the cubic reaches that y at x≈0.0442, past the line's end. Newton refinement clamps the line parameter and the caller emits a crossing even with a remaining gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate accepted without a convergence check
- confidence: sure

## Degenerate rectangles retain zero-length edges after cubic conversion
- where: packages/geom/src/paths/cubicContours.ts:44 (pathToCubicContours)
- scenario: A rectangle of width 0 and height 20 returns four segments, including two zero-length lines. Its equivalent drawn polygon returns two segments, as the documented zero-length straight segment rule requires. With both dimensions zero the rectangle returns a contour despite the lone-point rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle fast path bypasses degenerate segment filtering
- confidence: sure

## The drape band fills the gap between two selected anchors
- where: packages/geom/src/paths/drape.ts:201 (drapeBand)
- scenario: Select both ends of a 100-unit straight segment and set the radius to 20. The band should consist of x=0–20 and x=80–100, but it covers the entire segment because both of its only samples are inside.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal endpoint membership hides two transitions inside one interval
- confidence: sure

## The drape band draws a chord when a measured line becomes curved
- where: packages/geom/src/paths/drape.ts:192 (drapeBand)
- scenario: Measure an open segment from (0,0) to (100,0) with no handles, then draw its full band on the same anchors with new handles at (0,100) and (100,100). The band stays on y=0 even though the current curve reaches y=75, because the measured line provides only two samples.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drawing tessellation inherits the original segment's measurement resolution
- confidence: sure

## A curvature comb discards valid teeth when tangents are short
- where: packages/geom/src/paths/curvature.ts:159 (toothAt)
- scenario: Supply a unit circle as a CurvatureSource with curvature 1 and its correct tangent directions scaled to length 1e-13. Every tooth collapses and reports zero curvature despite the API reading only the direction of nonzero tangents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute length cutoff on a direction-only vector
- confidence: sure

## An infinite curvature sample count exhausts memory
- where: packages/geom/src/paths/curvature.ts:114 (combTeeth)
- scenario: Passing samplesPerSegment=Infinity, for example from dividing by a zero sample spacing, makes the synchronous sampling loop append teeth until the runtime exhausts memory or hits its array limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated sample count bounds an allocating loop
- confidence: sure

## Expanding an unrelated corner drops the explicit closing line's anchor source
- where: packages/geom/src/paths/corners.ts:254 (emitContour)
- scenario: For M0 0 L100 0 L100 100 L0 100 L0 0 Z with a bevel at (100,0), the uncut final L is replaced by Z. Its source index 4 disappears, so remapPerAnchor drops its value even though the closing line previously ended at its own explicit anchor. A gradient can lose the distinct color at the end of that edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close substitutes for an explicit line carrying independent anchor data
- confidence: sure

## A curvature tooth at an interior cusp uses a neighboring bend
- where: packages/geom/src/paths/curvature.ts:153 (toothAt)
- scenario: With cubic control points (3,-1), (-1,1), (-1,-1), (3,1) and three samples, the middle tooth stands at the cusp where the derivative and the reported cubic curvature are zero. The comb samples curvature at t=0.499 instead and draws a spike at the cusp.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint nudge also applies to interior stationary points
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

<!-- done: 13 findings, files read: 8 -->
