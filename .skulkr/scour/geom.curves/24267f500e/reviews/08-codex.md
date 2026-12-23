## Quadratic root solver returns the same real root twice
- where: packages/geom/src/curve.ts:38 (quadraticRoots)
- scenario: Solving t² - t + 0.25 for a tangency returns [0.5, 0.5]. The same solver feeds cubicAxisExtremaTs, which reports the same parameter twice for axis controls (0, 1, 0, 1). There is one distinct real solution, and the solver already returns a single root for a double root at zero.
- evidence: read
- severity: low
- size: line
- cause: missing zero-discriminant case
- confidence: sure

## NURBS endpoint curvature is measured at an interior point
- where: packages/geom/src/curves/nurbs.ts:122 (curvatureAt)
- scenario: Use unit-weight anchors (0,0), (0,0), (100,0), (100,100). At t=0 the first derivative vanishes, while just inside the curve the curvature grows toward the cusp. The endpoint query samples t=0.001 and supplies its large finite curvature to a comb tooth placed at the endpoint, bypassing the stationary-speed handling for the requested point.
- evidence: read
- severity: medium
- size: function
- cause: centered stencil shifts the evaluation parameter
- confidence: sure

## Curve-pair intersections miss interior tangencies
- where: packages/geom/src/intersect/segmentIntersections.ts:224 (segmentCrossings)
- scenario: Intersect quadratic controls (0,1), (50,-2), (100,4) with their reflection across the x-axis. Both curves touch at t=1/3 and x=100/3. Every dyadic endpoint on the first curve has strictly positive y because y=(3t-1)², and every endpoint on its reflection has strictly negative y. Thus the terminal chords neither cross nor share a stretch, so the routine never seeds refinement and reports no contact.
- evidence: read
- severity: medium
- size: function
- cause: refinement requires intersecting chords
- confidence: sure

## A segment through a point-sized rectangle misses the shared point
- where: packages/geom/src/hitRegion.ts:105 (segmentMeets)
- scenario: Query the segment (0,5)–(10,5) against rectRegion({x:5,y:5,width:0,height:0}). Its bounds contain (5,5), but neither endpoint is covered and every ring edge has zero length, which segmentsCross rejects. segmentMeets returns false even though the segment passes through the closed region.
- evidence: read
- severity: low
- size: function
- cause: single-point boundary passed to an intersection predicate that rejects zero-length edges
- confidence: sure

## A diagonal polygon edge can classify its own point as interior
- where: packages/geom/src/hitRegion.ts:62 (onRing)
- scenario: For polygonRegion with vertices (0,0), (49,49), (49,0), inside(1,1) should be false. The ray cast counts the crossing at x=49 and excludes the one at x=1. The boundary test projects (1,1) onto the first edge, where 49 × (1/49) rounds below 1, so its squared distance is positive and inside returns true.
- evidence: read
- severity: medium
- size: function
- cause: boundary membership uses exact equality after a rounded projection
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
