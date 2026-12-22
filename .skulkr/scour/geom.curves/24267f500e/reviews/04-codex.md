## Editing a cubic handle also changes the quadratic representation
- where: packages/geom/src/curves/bezierQuadratic.ts:7 (quadControl)
- scenario: Set the first outgoing handle of anchors (0,0) and (30,0) to (10,30) in the cubic representation, then switch to quadratic. Its midpoint moves from (15,0) to (15,7.5) because the quadratic averages that edited handle with the automatic incoming handle. SharedAnchor documents that edits to per-representation fields only affect that representation.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/anchorHandles.ts
- size: function
- cause: quadratic controls reuse cubic handle overrides
- confidence: sure

## An even-odd bow-tie can answer that it has no interior
- where: packages/geom/src/hitRegion.ts:72 (ringInteriorPoint)
- scenario: Use the lasso ring (0,0), (20,20), (0,20), (20,0). The only horizontal probe is at y=10, where both crossings coincide at x=10. interiorPoint returns null even though inside(10,5) is true and both lobes have open interiors.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a single probe can land at the self-intersection
- confidence: sure

## Mutating returned linear easing data changes future exports
- where: packages/geom/src/easingSpec.ts:66 (easingDataOf)
- scenario: An editor takes easingDataOf('linear'), narrows with 'bezier' in data, and assigns data.bezier = [0.42,0,1,1] while converting the preset to an editable curve. The assignment typechecks because the property is writable. Every later easingDataOf('linear') now returns the edited curve while resolveEasing('linear') still resolves the built-in straight curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared preset exposed through a writable property
- confidence: sure

## A line tangent to a quadratic can be absent from intersection results
- where: packages/geom/src/intersect/segmentIntersections.ts:200 (segmentCrossings)
- scenario: Intersect the quadratic with controls (0,9), (30,-21), (60,49) with the line from (0,0) to (60,0). The quadratic's y is 100(t-0.3)^2 and it touches at (18,0). Every subdivision endpoint is dyadic and therefore above y=0. The terminal chord is entirely above the line, so no candidate is sent to refinement and the documented touch is missed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal chords are the only intersection seeds
- confidence: sure

## The line fast path ignores the overlap hit limit
- where: packages/geom/src/intersect/segmentIntersections.ts:166 (segmentCrossings)
- scenario: Call segmentCrossings with lines (0,0)–(20,0) and (5,0)–(15,0) and maxHits=1 to get one representative of the overlap. The line fast path returns both overlap endpoints despite the documented cap. The curved path can also exceed the cap when a terminal pair adds both shared endpoints.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlap results bypass the per-hit limit
- confidence: sure

## Writing a closed run discards an explicit line anchor at the start point
- where: packages/geom/src/intersect/writeSubpaths.ts:19 (writeSubpaths)
- scenario: A closed triangle encoded as M0 0 L20 0 L10 20 L0 0 Z has an explicit final line and anchor at (0,0). pathSegments keeps that line and adds no synthetic close because the pen is already at the start. Writing the run drops the explicit line, so the advertised round trip loses an anchor.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/pathSegments.ts, packages/geom/src/booleans/contours.ts
- size: design
- cause: explicit return line and implicit closing edge have the same representation
- confidence: sure

## Nearest-point queries start an origin-relative implicit subpath at zero
- where: packages/geom/src/nearest.ts:150 (nearestOnPath)
- scenario: A PolygonPath with origin (100,100) and a leading L to relative (20,0) draws from (100,100) to (120,100), as the segment walker documents. pathDistanceToPoint passes its world coordinates to nearestOnPath, which has no start argument and measures the invented diagonal from (0,0) to (120,100). A probe at (60,50) gets zero distance to that diagonal.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathDistance.ts
- size: function
- cause: implicit pen origin missing from nearestOnPath API
- confidence: sure

## Uniform NURBS sampling visibly cuts across a weighted curve near an endpoint
- where: packages/geom/src/curves/nurbs.ts:103 (nurbs.toPath)
- scenario: Set controls to (0,0), (0,1000), (1000,1000) with weights 0.001, 0.001, 8, all within the representation's weight controls. evaluate at t=0.005 gives approximately (167,175), while toPath draws a single line from (0,0) to about (665,675) across that parameter range. The path misses the evaluated curve by several world units near the start and the error grows with zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed parameter intervals ignore geometric error
- confidence: sure

## Offset flattening can accept a chord whose edge exceeds the tolerance
- where: packages/geom/src/flatten.ts:48 (edgesWithin)
- scenario: Flatten a quadratic with controls (0,0), (1,0.04), (20,0), tolerance 0.5, and offset 1000. The control is 0.04 from the chord and the angle estimate is about 0.33, so only the endpoint is emitted. At the start the lower true offset has y approximately -999.20 from the tangent (1,0.04), over 0.79 away from even the infinite lower chord edge y=-1000. A wide stroked curve can therefore exceed the requested edge error despite passing the acceptance test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: symmetric arc estimate ignores the chord's angle to each endpoint tangent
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
