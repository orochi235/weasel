## NURBS curvature at the endpoint uses derivatives from farther along the curve
- where: packages/geom/src/curves/nurbs.ts:122 (curvatureAt)
- scenario: Set the three NURBS anchors to (0,0), (100,0), and (100,100), with weights 8, 0.001, and 8. At t=0 the speed is 0.025 and the second derivative's y component is 200, so the signed curvature is 320000. The function centers its stencil at 0.001, where the curve is already moving much faster, and reports a much smaller curvature. The endpoint comb uses this value at the starting anchor.
- evidence: read
- severity: medium
- size: function
- cause: interior finite difference used for endpoint queries
- confidence: sure

## A segment passing through a point-sized selection region does not register a hit
- where: packages/geom/src/hitRegion.ts:105 (segmentMeets)
- scenario: Query a horizontal stroke from (0,5) to (10,5) against rectRegion({x:5,y:5,width:0,height:0}). The point lies on the stroke, but neither stroke endpoint is covered, and segmentsCross rejects every zero-length ring edge. The shared point should count as a hit.
- evidence: read
- severity: medium
- size: function
- cause: edge intersection predicate excludes point edges
- confidence: sure

## Curve intersections miss isolated tangencies between subdivision vertices
- where: packages/geom/src/intersect/segmentIntersections.ts:229 (segmentCrossings)
- scenario: Pass the quadratic with controls (0,1), (3,-2), (6,4) and its reflection across y=0. They touch at (2,0), since their y coordinates are ±(3t−1)². Every subdivision endpoint is dyadic, so the upper chords stay strictly above y=0 and the lower chords stay strictly below it. Chord intersection therefore yields no seed and the touch is omitted.
- evidence: read
- severity: medium
- size: function
- cause: chord crossings required to seed refinement
- confidence: sure

## A polygon can exclude an exact point on its diagonal edge
- where: packages/geom/src/hitRegion.ts:62 (onRing)
- scenario: Query covers(1,1) on the triangular ring (0,0), (49,49), (0,49). The ray test excludes the diagonal at x=1, so boundary membership depends on onRing. The projection computes t=1/49, and multiplying that rounded value by 49 gives 0.9999999999999999. The squared residual is positive and the boundary point is rejected. This also affects the midpoint tests used for a straight stroke along a lasso edge.
- evidence: read
- severity: medium
- size: function
- cause: exact zero test after a rounded projection
- confidence: sure

## Collinear chords produce crossings between disjoint curves
- where: packages/geom/src/intersect/segmentIntersections.ts:234 (segmentCrossings)
- scenario: Intersect a quadratic with controls (0,0), (50,0.00005), (100,0) and a straight quadratic with controls (25,0), (50,0), (75,0). The first curve has positive y everywhere in the second curve's x-range. Both pieces pass the flatness cutoff immediately. Their chords overlap, and the sampled separation at both overlap ends is less than the residual threshold, so segmentCrossings reports two hits. The same straight geometry encoded as a line goes through the line solver and correctly reports none.
- evidence: read
- severity: low
- size: function
- cause: chord overlap and a loose residual treated as evidence of curve overlap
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

<!-- done: 5 findings, files read: 25 -->
