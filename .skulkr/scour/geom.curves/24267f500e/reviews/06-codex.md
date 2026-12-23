## A cache builder that reads its own key can recurse until the stack overflows
- where: packages/geom/src/bvh/settledCache.ts:49 (createSettledCache.read)
- scenario: A memoized geometry builder calls a helper that requests the same key from the cache with the same builder. With reads set to 1 the nested read immediately invokes the builder again, repeatedly, because the entry has no in-progress state. The cache should detect a circular build or give the nested read the same fallback it uses before a value is available.
- evidence: read
- severity: low
- fix: packages/geom/src/bvh/settledCache.ts
- size: function
- cause: cache entry has no in-progress state
- confidence: sure

## The command coordinate-count API types unsupported opcodes as valid numbers
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: A caller validating an imported Uint8Array of path commands can ask for the coordinate count of byte 5, for example when summing the expected coordinate count before walking the stream. The signature says number but returns undefined, so the sum becomes NaN. The walker already relies on this undefined result to identify an unknown opcode.
- evidence: read
- severity: low
- fix: packages/geom/src/index.ts, packages/geom/src/paths/transform.ts, packages/geom/src/paths/cornerCarry.ts, packages/geom/src/booleans/ops.laws.pbt.test.ts
- size: design
- cause: numeric lookup signature omits missing entries
- confidence: sure

## NURBS conversion skips visible bends compressed into a small parameter interval by weights
- where: packages/geom/src/curves/nurbs.ts:115 (nurbs.toPath)
- scenario: Use three anchors at (0,0), (0,1000), and (1000,0) with weights 0.1, 8, and 8, all within the representation's slider range. The first chord goes from (0,0) to roughly (6,713). At t=1/256 the evaluated curve is near (1,386), more than two world units from that chord. Increasing the drawing size increases the error proportionally. The converted path should refine where the rational curve bends away from its chords.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/nurbs.ts
- size: function
- cause: uniform parameter sampling ignores geometric error
- confidence: sure

## A point exactly on an integer-coordinate lasso edge can be outside the hit region
- where: packages/geom/src/hitRegion.ts:66 (onRing)
- scenario: Use a triangular lasso with vertices (0,0), (100,100), (0,100). The point (29,29) lies on its diagonal. The even-odd test excludes the diagonal on this side, and projection in pointSegmentDistance2 reconstructs the coordinates as 0.29 × 100 = 28.999999999999996. The exact zero-distance test then misses the boundary, so covers can reject a path endpoint that the closed region should include.
- evidence: read
- severity: medium
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: exact zero test after reconstructing a floating-point projection
- confidence: sure

## A point-sized query rectangle misses an open stroke that passes through it
- where: packages/geom/src/hitRegion.ts:105 (segmentMeets)
- scenario: Query pathIntersectsRect with linePath from (0,0) to (10,0) and a rectangle at (5,0) with width and height zero. Neither segment endpoint is covered and the ring has only zero-length edges, which segmentsCross rejects. The function returns false even though the stroke and the query share (5,0).
- evidence: read
- severity: low
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: region contact uses a proper-segment crossing predicate for point edges
- confidence: sure

## Two quadratic curves can touch without producing a crossing
- where: packages/geom/src/intersect/segmentIntersections.ts:232 (segmentCrossings)
- scenario: Intersect quadratics with controls (0,1), (15,-2), (30,4) and (0,-1), (15,2), (30,-4). They touch at (10,0) at t=1/3 on both. Every subdivision endpoint is at a dyadic parameter, so every chord of the first curve is strictly above y=0 and every chord of the second is strictly below. The flat-piece branch provides no seed for Newton and reports no contact, so the touch cannot act as a trim stop.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/segmentIntersections.ts
- size: function
- cause: refinement requires a chord crossing or collinear chord overlap
- confidence: sure

## Crossing deduplication can stall on an ordinary dense grid
- where: packages/geom/src/intersect/pathCrossings.ts:60 (pathCrossings)
- scenario: Ask for crossings between two imported paths containing 500 separate horizontal lines and 500 separate vertical lines, each running across the grid. Their 250,000 distinct crossings each scan all earlier results to confirm uniqueness. That takes over 31 billion stop-pair comparisons in a synchronous API even though each segment pair is cheap.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/pathCrossings.ts
- size: function
- cause: deduplication scans every accepted result
- confidence: sure

## Cubic easing exports can emit time handles the runtime already clamps
- where: packages/geom/src/easingSpec.ts:57 (easingBezier)
- scenario: Provide an animation key with a custom bezier of [-0.2, 0.3, 1.2, 0.7]. The runtime resolver clamps the first and third entries to 0 and 1, while easingBezier returns the original tuple. The CSS writer in packages/svg/src/animate/easing.ts uses that tuple verbatim and produces an invalid CSS timing function. The exported timing should match the curve that plays.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts
- size: function
- cause: export reads unnormalized control points
- confidence: sure

## Endpoint curvature teeth use the curvature of a different point on a weighted NURBS curve
- where: packages/geom/src/curves/nurbs.ts:126 (nurbs.curvatureAt)
- scenario: In the curve lab put anchors at (0,0), (100,0), and (100,100) with weights 8, 0.1, and 8. At t=0 the rational quadratic has velocity (2.5,0) and vertical acceleration 200, giving curvature 32. The endpoint tooth uses a stencil centered at t=0.001, returning about 25 at the t=0 point. The difference appears even within the weight slider range and also affects every query in the first and last 0.001 of the parameter range.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/nurbs.ts
- size: function
- cause: centered stencil shifts the requested evaluation point at the ends
- confidence: sure

## The root package documentation omits a required runtime dependency
- where: packages/geom/src/index.ts:1 (package documentation)
- scenario: A consumer integrating the geometry kernel based on the root reference reads that blits is its only dependency. The root also re-exports easingSpec, which imports getOwn from @weasel-js/registry, and the manifest declares registry. The stated dependency footprint is wrong for consumers checking which packages their integration must resolve.
- evidence: read
- severity: low
- fix: packages/geom/src/index.ts
- size: line
- cause: package overview predates the registry import
- confidence: sure

## A zero-size RectPath produces four stroke segments and self-crossings
- where: packages/geom/src/intersect/pathSegments.ts:27 (pathSegments)
- scenario: Pass a RectPath with x=10, y=20, width=0, and height=0 to pathSegments. The rectangle parser supplies four zero-length lines and this function returns all four despite its documented omission of zero-length lines. pathCrossings then reports distinct self-crossings at (10,20) because their segment indices differ. The equivalent polygon command stream yields no segments or self-crossings.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/contours.ts
- size: function
- cause: rectangle parsing bypasses the zero-length filtering used for command paths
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

<!-- done: 11 findings, files read: 25 -->
