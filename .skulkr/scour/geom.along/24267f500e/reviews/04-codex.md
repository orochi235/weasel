## A 2D length table silently passes through the 3D query
- where: packages/geom/src/3d/along3.ts:13 (pointAtLength)
- scenario: Pass the result of the root barrel's pathLengthTable to the 3D query while placing objects along a 3D route. Both barrels use the same LengthTable type, so the call typechecks and places objects on z=0 without any explicit conversion. The dimension-specific query should require a 3D table.
- evidence: read
- severity: low
- fix: packages/geom/src/along/lengthTable.ts
- size: design
- cause: dimension erased from the table type
- confidence: sure

## A zero-area rectangle reports interior overlap
- where: packages/geom/src/box.ts:76 (rectsOverlap)
- scenario: rectBetween(5, 2, 5, 8) produces a vertical drag rectangle. Testing it against {x:0,y:0,width:10,height:10} returns true even though the drag rectangle has no interior.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strict edge comparisons assume positive extents
- confidence: sure

## Positive angles can round to zero during wrapping
- where: packages/geom/src/angle.ts:37 (wrapPositive)
- scenario: A small positive heading such as 1e-16 radians is already in range. Adding 2π rounds it to 2π, and the second remainder returns zero instead of the original angle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unnecessary addition for nonnegative residues
- confidence: sure

## A truncated ray direction is treated as an infinite component
- where: packages/geom/src/bvh/bvhQuery.ts:168 (entry)
- scenario: Pass a 2D direction [0,1] to a 3D tree, with the origin inside a stored box. The missing z direction takes the infinite-direction branch and the visitor receives a hit at t=0. A missing direction component should invalidate the ray just as NaN does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undefined survives the NaN guard
- confidence: sure

## The first post-close anchor can move the previous run's fraction boundary
- where: packages/geom/src/along/lengthTable.ts:181 (lengthAtSegmentFraction)
- scenario: Extend the existing post-Z triangle fixture in lengthTable.test.ts with another L after L20 20. At fraction 3/4, the first run owns exactly three of four anchor segments, so the result should end at the triangle's perimeter. The global lengthAtAnchor search on id 3 selects the later duplicate breakpoint at L20 20, adding the uncounted segment to the previous run. Fractions just below 3/4 approach the perimeter instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run-local segment accounting uses global duplicate-anchor lookup
- confidence: sure

## Exact length measurement drops a small closed curve
- where: packages/geom/src/along/pathTable.ts:55 (anchorRun)
- scenario: Measure pathFromD('M0 0 Q0.4 0 0 0 Z'). At the default 0.5 flattening tolerance, the quadratic contributes just its coincident endpoint, which the contour builder drops and records as closeAnchor. The resulting one-point polyline fails the n >= 2 test and loses the quadratic controls. The table returns total 0 for an out-and-back curve of length 0.4.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closing control attachment depends on flattened point count
- confidence: sure

## Measuring a long single contour can throw while collecting anchors
- where: packages/geom/src/along/lengthTable.ts:257 (anchorBreakpoints)
- scenario: Build a length table for a streamed pen trace or imported contour with 200,000 distinct vertices. After computing the lengths successfully, spreading all the anchor IDs into one push exceeds the argument limit in engines such as V8. The number of vertices should be limited by storage rather than the function argument limit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## Editing a control buffer makes curve queries depend on whether the table was queried first
- where: packages/geom/src/along/lengthTable.ts:99 (segmentArc)
- scenario: Build a length table for a quadratic from (0,0) to (10,0) with a mutable control buffer [5,0], then move the control to [5,10] during a drag. A prior midpoint query leaves the original straight quadratic cached. With no prior query, the midpoint uses the edited quadratic with the original total of 10. The table needs a consistent snapshot or an explicit invalidation contract.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: eager totals and lazy curve data read mutable inputs at different times
- confidence: sure

## A leading move-only subpath loses the start boundary
- where: packages/geom/src/along/positions.ts:17 (pointAtLength)
- scenario: Query length 0 for pathFromD('M10 10 M100 100 L110 100'). The first run ends at length 0 at (10,10). The search skips it because it has no segment and returns (100,100) with a nonzero tangent, despite the documented earlier-run rule for shared lengths.
- evidence: read
- severity: low
- fix:
- size: function
- cause: run selection excludes singleton runs
- confidence: sure

## Scale-about-pivot instructions move the pivot
- where: packages/geom/src/affine.ts:26 (scale)
- scenario: Following the documented translate → scale → inverse translate order around pivot (10,0), with a factor of 2, applies T(-10)·S(2)·T(10) and sends the pivot to (30,0). The pivot should remain at (10,0), as it does with the order documented by rotateAboutPoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: application order reversed in the documentation
- confidence: sure

## Files read

packages/geom/src/3d/along3.ts
packages/geom/src/3d/index.ts
packages/geom/src/3d/mat4.ts
packages/geom/src/3d/portCurve3.ts
packages/geom/src/3d/ray3.ts
packages/geom/src/3d/vec3.ts
packages/geom/src/affine.ts
packages/geom/src/affineFit.ts
packages/geom/src/along/along.bench.ts
packages/geom/src/along/arcLookup.ts
packages/geom/src/along/bezier.ts
packages/geom/src/along/curvePosition.ts
packages/geom/src/along/lengthTable.ts
packages/geom/src/along/pathTable.ts
packages/geom/src/along/positions.ts
packages/geom/src/angle.ts
packages/geom/src/box.ts
packages/geom/src/bvh/bvh.ts
packages/geom/src/bvh/bvhQuery.ts

<!-- done: 10 findings, files read: 19 -->
