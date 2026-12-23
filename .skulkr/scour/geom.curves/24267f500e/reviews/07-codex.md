## Curve crossings miss an interior tangency when neither chord reaches the contact
- where: packages/geom/src/intersect/segmentIntersections.ts:226 (segmentCrossings)
- scenario: Intersect quadratics with controls (0,1), (50,-2), (100,4) and (0,-1), (50,2), (100,-4). Both have x=100t and their heights are ±(3t−1)². They touch at t=1/3. Subdivision uses dyadic parameters, so every endpoint of an upper piece is above y=0 and every endpoint of a lower piece is below y=0. The terminal chord tests miss the touch, leaving Newton with no seed.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/segmentIntersections.ts
- size: function
- cause: chord intersection required to seed refinement
- confidence: sure

## A collapsed rectangle misses a segment overlapping its boundary
- where: packages/geom/src/hitRegion.ts:114 (segmentMeets)
- scenario: Query the zero-height rectangle at (0,0) with width 10 against the line from (-5,0) to (15,0). The endpoints are outside the rectangle and segmentsCross rejects collinear overlap, so the query misses a shared interval of length 10. Zero-height rectangles can arise in an axis-aligned selection drag.
- evidence: read
- severity: medium
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: single-point crossing predicate used for boundary overlap
- confidence: sure

## Polygon coverage can exclude exact points on horizontal edges
- where: packages/geom/src/hitRegion.ts:66 (onRing)
- scenario: Use the polygon with vertices (0,0), (49,0), (49,-10), (0,-10) and probe (1,0). The even-odd test excludes this top edge and the distance test reconstructs its projection with (1/49)*49, which rounds below 1. The boundary point is reported uncovered. An orientation and bounds test on these coordinates would classify it on the edge exactly.
- evidence: read
- severity: medium
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: exact zero test after rounded projection
- confidence: sure

## Overlapping chords can invent a cut where the curves are disjoint
- where: packages/geom/src/intersect/segmentIntersections.ts:231 (segmentCrossings)
- scenario: Intersect the horizontal quadratic with controls (0,0), (50,0), (100,0) and the shallow quadratic with controls (25,0), (75,0.00008), (125,0). Both pass the flatness test immediately. Their chords overlap from x=25 to x=100, so the code reports both ends. At x=100 the second curve is 0.00003 above the first, which passes the extent-scaled residual test. The only real intersection is at x=25. A trim using these crossings gets a false stop.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/segmentIntersections.ts
- size: function
- cause: chord overlap treated as curve overlap
- confidence: sure

## Runtime accepts a cubic easing that exports as invalid CSS
- where: packages/geom/src/easingSpec.ts:57 (easingBezier)
- scenario: A key with easing { bezier: [-0.2, 0.4, 0.8, 1] } plays with x1 clamped to 0 by resolveEasing. cssTimingOf in packages/svg/src/animate/easing.ts serializes easingBezier's raw x1 of -0.2, so the browser discards the timing function. The two paths should use the same effective control points.
- evidence: read
- severity: medium
- fix: packages/geom/src/easingSpec.ts, packages/svg/src/animate/easing.ts
- size: function
- cause: normalization applied only during evaluation
- confidence: sure

## NURBS curvature reads an interior sample at a stationary endpoint
- where: packages/geom/src/curves/nurbs.ts:126 (nurbs.curvatureAt)
- scenario: Give NURBS four default-weight controls (0,0), (0,0), (32,0), (96,96), which produce x=96t² and y=96t³. At t=0 the derivative vanishes, so the shared curvature rule returns zero for those endpoint derivatives. The shifted stencil instead reports a large positive curvature from samples around t=0.001. The curve lab's comb draws that interior bend at the stationary endpoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/nurbs.ts
- size: function
- cause: sample stencil shifted away from requested parameter
- confidence: sure

## A reentrant settled-cache read can return two values for one settled key
- where: packages/geom/src/bvh/settledCache.ts:50 (createSettledCache)
- scenario: With reads=1, an outer read for ['scene', 1] runs a builder that calls read for the same key with a fallback builder. The inner builder caches its object. If the outer builder then returns a distinct object, read hands that outer object to the first reader while subsequent readers receive the fallback object. The cache promises the same built value on subsequent reads at an unchanged key.
- evidence: read
- severity: low
- fix: packages/geom/src/bvh/settledCache.ts
- size: function
- cause: return value ignores cache populated during build
- confidence: sure

## Zero-length rectangle sides leak into the stroke segment list
- where: packages/geom/src/intersect/pathSegments.ts:27 (pathSegments)
- scenario: A RectPath with width 0 and height 10 yields two point segments alongside the two vertical sides because the rectangle branch of parseSubpaths emits all four edges. An equivalent polygon command path drops its two zero-length lines. pathSegments promises to omit them, and the extra edges alter the segment indices and can produce extra crossing stops at the endpoints of the collapsed rectangle.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/contours.ts
- size: function
- cause: rectangle parsing bypasses zero-length line filter
- confidence: sure

## Offset flattening ignores errors past the finite chord's ends
- where: packages/geom/src/flatten.ts:61 (edgesWithin)
- scenario: Flatten the quadratic (0,0), (50,0.5), (100,0) with tolerance 0.6 and offset 100. The centerline bound is 0.5 and the normal contribution tested is about 0.005, so one chord is emitted. At its start the true upper offset edge is approximately (-1,99.995), one unit from the closest point of the emitted upper edge running from (0,100) to (100,100). The wide stroke exceeds the stated tolerance at its open end.
- evidence: read
- severity: low
- fix: packages/geom/src/flatten.ts
- size: function
- cause: offset error bounded against an infinite line
- confidence: sure

## Files read

packages/geom/src/bvh/bvhTree.ts
packages/geom/src/bvh/settledCache.ts
packages/geom/src/commands.ts
packages/geom/src/curve.ts
packages/geom/src/curves/anchorHandles.ts
packages/geom/src/curves/bezierCubic.ts
packages/geom/src/curves/bezierQuadratic.ts
packages/geom/src/curves/curvatureSource.ts
packages/geom/src/curves/index.ts
packages/geom/src/curves/nurbs.ts
packages/geom/src/curves/spiro.ts
packages/geom/src/curves/types.ts
packages/geom/src/easingSpec.ts
packages/geom/src/easings.ts
packages/geom/src/flatten.ts
packages/geom/src/glMat3.ts
packages/geom/src/hitRegion.ts
packages/geom/src/index.ts
packages/geom/src/intersect/pathCrossings.ts
packages/geom/src/intersect/pathSegments.ts
packages/geom/src/intersect/segmentIntersections.ts
packages/geom/src/intersect/writeSubpaths.ts
packages/geom/src/meanScale.ts
packages/geom/src/nd/index.ts
packages/geom/src/nearest.ts

<!-- done: 9 findings, files read: 25 -->
