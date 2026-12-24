## NURBS endpoint curvature is evaluated at an interior parameter
- where: packages/geom/src/curves/nurbs.ts:126 (curvatureAt)
- scenario: Use four anchors (0,0), (0,100), (100,100), (100,0) with weights 1, 0.001, 1, 1, all offered by the representation. At t=0 the derivative is (0,0.3) and the second derivative has x component 600, so signed curvature is about −6667. The stencil centered at 0.001 averages over the rapid change in tangent and yields a much smaller magnitude. The endpoint tooth reports that estimate rather than the endpoint curvature.
- evidence: read
- severity: medium
- size: function
- cause: fixed centered stencil shifted off endpoints
- confidence: sure

## NURBS path conversion cuts off tight bends near light-weight endpoints
- where: packages/geom/src/curves/nurbs.ts:114 (toPath)
- scenario: Use weights 0.001, 1, 1, 1 and anchors (0,0), (0,300), (300,0), (300,300). The first uniform chord spans t=0 to 1/64 and ends around (4.6,289), while at t=0.002 the curve is around (0.51,257). That point is over three world units from the rendered chord, enough to separate a point evaluated on the curve from the displayed stroke at 1× zoom.
- evidence: read
- severity: medium
- size: function
- cause: fixed parameter sampling ignores geometric flatness
- confidence: sure

## Polygon hit regions can exclude a point exactly on a horizontal boundary
- where: packages/geom/src/hitRegion.ts:66 (onRing)
- scenario: For the ring (0,0), (49,0), (49,−10), (0,−10), ask whether it covers (1,0). The even-odd ray test excludes the maximum y edge. Projecting onto that edge and reconstructing x computes (49 / 2401) × 49, which rounds below 1. The resulting nonzero distance makes the boundary test fail, although the point lies exactly on the edge.
- evidence: read
- severity: medium
- size: function
- cause: exact zero test after rounded projection
- confidence: sure

## Two quadratic strokes that touch can have no reported crossing
- where: packages/geom/src/intersect/segmentIntersections.ts:232 (segmentCrossings)
- scenario: Intersect quadratic segments with controls (0,1), (3,−2), (6,4) and (0,−1), (3,2), (6,−4). They touch at (2,0) with both parameters 1/3. Every dyadic subdivision endpoint misses 1/3, so the two sets of chord endpoints stay strictly on opposite sides of y=0. Around the contact the chord extension slack is too small to seed Newton, and the flatness cutoff drops the contact.
- evidence: read
- severity: medium
- size: function
- cause: refinement requires a crossing between chords
- confidence: sure

## Empty subpaths shift the reported index of later crossings
- where: packages/geom/src/intersect/pathSegments.ts:27 (pathSegments)
- scenario: Read the SVG path M0 0 M10 10 L20 10 and cross it with M15 0 L15 20. The horizontal segment is in subpath 1 of the source. The parser drops the first move-only subpath, so the crossing reports subpath 0 despite PathSegment documenting an index among the path's subpaths. A caller using that stop to address the source path selects the move-only subpath.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/contours.ts, packages/geom/src/intersect/pathCrossings.ts, packages/geom/src/paths/snipPath.ts
- size: design
- cause: positional index assigned after removing empty subpaths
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
