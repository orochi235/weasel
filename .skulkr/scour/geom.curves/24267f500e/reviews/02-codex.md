## A nested cache read publishes the outer value under the inner key
- where: packages/geom/src/bvh/settledCache.ts:48 (createSettledCache)
- scenario: With reads: 1, a build for A consults the same cache for a dependency at B, then returns A's result. The inner read changes the recorded key to B, and the outer read replaces the cached B result with A's. The next read of B returns A's value without consulting its builder.
- evidence: read
- severity: low
- size: function
- cause: cache publication ignores reentrant key changes
- confidence: sure

## Quadratic curves change when a cubic-only handle is edited
- where: packages/geom/src/curves/bezierQuadratic.ts:7 (quadControl)
- scenario: With anchors (0,0) and (12,0), set the first anchor's cubic outHandle to (4,12). The quadratic midpoint rises from y=0 to y=3, even though the shared anchor contract says per-representation edits affect only their own representation and labels the handles as cubic.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/types.ts
- size: line
- cause: shared handle semantics disagree with the public field contract
- confidence: sure

## A retraced lasso tip hides the lasso's interior
- where: packages/geom/src/hitRegion.ts:88 (ringInteriorPoint)
- scenario: A lasso traces (5,-5), (5,0), (10,0), (10,10), (0,10), (0,0), (5,0), then closes. Its lowest scanline crosses only the retraced stem at x=5 twice, so interiorPoint returns null even though (5,5) lies in the open interior. The same early return occurs if a coincident pair precedes a positive-width span on the first scanline.
- evidence: read
- severity: medium
- size: function
- cause: examines only the first crossing pair of the lowest scanline
- confidence: sure

## Line-to-curve tangencies disappear between subdivision samples
- where: packages/geom/src/intersect/segmentIntersections.ts:194 (segmentCrossings)
- scenario: Intersect quadratic controls (0,1), (15,-2), (30,4) with a horizontal line from (0,0) to (30,0). The curve has y=(1-3t)² and touches at (10,0). The subdivision endpoints are dyadic and miss t=1/3, so both ends of every candidate chord have strictly positive y and the chord test never seeds refinement. The path crossing and trim callers receive no touch.
- evidence: read
- severity: medium
- size: function
- cause: tangent roots require intersecting approximation chords
- confidence: sure

## Flat overlapping chords can report crossings between disjoint strokes
- where: packages/geom/src/intersect/segmentIntersections.ts:200 (segmentCrossings)
- scenario: Intersect a quadratic with controls (100,0), (105,0.00005), (110,0) against the line (104,0) to (106,0). The quadratic is above the line throughout that interval, but both pieces are accepted as flat and their chords overlap. Evaluating the overlap endpoints gives a vertical gap of about 0.000024, below the position-dependent acceptance threshold of about 0.000105, so two crossings are returned. Translating both strokes 100 units left makes the same test return none.
- evidence: read
- severity: medium
- size: function
- cause: overlap candidates use a residual tolerance tied to position
- confidence: sure

## An overlap can exceed the caller's crossing limit
- where: packages/geom/src/intersect/segmentIntersections.ts:168 (segmentCrossings)
- scenario: Call segmentCrossings for horizontal lines (0,0)–(10,0) and (2,0)–(8,0) with maxHits=1. It returns both overlap endpoints. The curve subdivision path can likewise append two overlap endpoints after reaching a leaf with only one slot left.
- evidence: read
- severity: low
- size: function
- cause: hit limit is absent from the line shortcut and per-hit append
- confidence: sure

## Writing a closed run deletes an explicitly authored final line anchor
- where: packages/geom/src/intersect/writeSubpaths.ts:24 (writeSubpaths)
- scenario: Round-trip a closed subpath M 0 0 L 10 0 L 5 10 L 0 0 Z through pathSegments and writeSubpaths, as snipping another subpath can do. The segment reader keeps the explicit final line and adds no closing edge. The writer removes that line anyway, replacing it with Z and losing its authored endpoint anchor despite the documented anchor-preserving round trip.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/pathSegments.ts, packages/geom/src/booleans/contours.ts, packages/geom/src/paths/snipPath.ts
- size: design
- cause: synthetic and authored closing lines have identical representations
- confidence: sure

## A local NURBS edit can vanish entirely from the rendered path
- where: packages/geom/src/curves/nurbs.ts:109 (toPath)
- scenario: Make a 259-anchor cubic NURBS with x advancing by 10 at each anchor and y=0 everywhere except anchor index 7 at y=100. That basis function is positive only between knots 4/256 and 8/256 and vanishes at both. The 64-step sampling grid has no point strictly between those knots, so the generated path is perfectly flat while evaluate reports a visible bump.
- evidence: read
- severity: medium
- size: function
- cause: fixed global sample count ignores knot spans
- confidence: sure

## Offset flattening can accept a stroke edge outside the requested tolerance
- where: packages/geom/src/flatten.ts:59 (edgesWithin)
- scenario: Flatten quadratic controls (0,0), (1,1), (100,0) with offset 100 and tolerance 20. The control point is 1 unit from the chord, and the turn test estimates under 19 units, so the whole curve becomes one horizontal chord. At the open start, the true upper offset is at y=100/√2 because the tangent is at 45 degrees. The chord's upper edge is at y=100, over 29 units away even from the infinite chord edge line.
- evidence: read
- severity: medium
- size: function
- cause: symmetric circular sagitta estimate assumes the chord bisects the tangent turn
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
