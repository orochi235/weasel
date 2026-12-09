## Bending through a spine corner depends on where the source edge was split
- where: packages/geom/src/paths/bendAlongPath.ts:67 (bendAlongPath)
- scenario: Bend an open line from (0,0) to (200,0) along the spine (0,0) → (100,0) → (100,100) with baseline 0 and a second source contour at y=10 to establish the bounds, then inspect that offset contour. When its horizontal edge has a source anchor at x=100, the spine break falls at a segment boundary. The two segments are fit separately with the shared endpoint evaluated on just one side of the break, so one fit absorbs a 14-unit jump. The equivalent unsplit edge gets two one-sided samples and an explicit corner join.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendWarp.ts
- size: design
- cause: spine breaks handled only inside individual source segments
- confidence: sure

## Explicit point contours closed with Z are omitted from bounds
- where: packages/geom/src/paths/bounds.ts:69 (drawnBoundsOf)
- scenario: A polygon with `M50 60 Z` is a point contour, which the contour decoder can preserve as a stroked dot. Its drawn bounds are null and a bounds union skips it, while the equivalent `M50 60 L50 60 Z` contributes a zero-size box at (50,60). A bare move should still be ignored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close commands never contribute to drawn bounds
- confidence: sure

## Rebasing a path can turn an ignored leading close into a stroked dot
- where: packages/geom/src/paths/builder.ts:181 (rebased)
- scenario: Build with `close().moveTo(20,20).lineTo(30,20)`, then build the same command sequence with `setOrigin(10,10)` at the end. Before rebasing the leading close has no subpath to close. Rebasing inserts an M before that close and creates a visible point contour at (0,0) with round caps, even though changing the coordinate origin should preserve the drawing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit move inserted ahead of a leading close
- confidence: sure

## An empty polyline can pull a bounds union back to the origin
- where: packages/geom/src/paths/builder.ts:213 (polylineFromPoints)
- scenario: Pass `polylineFromPoints([])` and a rectangle at (100,100) to `boundsOfPaths`. The empty polyline is represented as a zero-size rectangle at (0,0), so the combined box reaches (0,0). A polyline with no vertices should contribute no point, just as an empty polygon contributes none.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty input represented as a point-sized rectangle
- confidence: sure

## A nearby disjoint contour can flip which side grows
- where: packages/geom/src/paths/contourSides.ts:74 (filledSideAt)
- scenario: Classify the top edge of a clockwise rectangle from (0,0) to (100,0.004), with a disjoint filled rectangle spanning y=-0.02 to -0.005 above its midpoint. The initial probes at y=±0.01 see fill above and empty space below, so growRegion offsets the thin rectangle inward. The nearer pair at y=±0.001 sees that its fill is below. Offset corner tracing uses the same helper and can likewise shrink the setback on a convex apex when the first probe crosses its far edge and the opposite probe enters a separate contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first asymmetric probe wins even across other boundaries
- confidence: sure

## Corner decoding starts an implicit contour at zero instead of its stored origin
- where: packages/geom/src/paths/cornerSegments.ts:65 (decodeContours)
- scenario: Apply a corner spec to the first endpoint of a path with origin (100,100), commands L,L, and stored endpoints (10,0),(10,10). The first line should run from (100,100) to (110,100). Corner decoding converts the stored endpoints to path space but starts the walk at (0,0), so it computes the wrong incident edge and emits a long unintended segment to the corner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: path-space coordinates walked without the implicit start origin
- confidence: sure

## Corner restoration can redraw a surviving cut with different tangents
- where: packages/geom/src/paths/cornerRestore.ts:246 (failedPlacements)
- scenario: Take a round cut whose incoming cubic has endpoints (-20,0) and (20,0), controls (-7,20) and (7,-20), and a setback equal to the arc length from its midpoint (0,0) to (20,0). Give the corner a long vertical outgoing edge. In the expanded result, reflect only the retained incoming cubic across y=0, keeping the cut and outgoing edge intact. Restoration can extend the reflected cubic to the same anchor and recover the same cut endpoints because reflection preserves length. The cut-start tangent has changed, so expanding the restored result redraws the round cut around a different tangent intersection. The fold should be rejected when it changes the cut between those endpoints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restored geometry validated only at the cut endpoints
- confidence: likely

## An isolated constant cubic changes the fit of a bent shape
- where: packages/geom/src/paths/bendAlongPath.ts:47 (bendAlongPath)
- scenario: Stretch `M0 0 L10 0 L10 4 L0 4 Z M500 500 C500 500 500 500 500 500` onto a straight spine 100 units long. The constant cubic reaches the bend's bounds calculation, so the rectangle spans only about 2 units of the spine and its vertical baseline shifts by about 248 units. Replacing the cubic with `L500 500` leaves the rectangle at full width with its original midpoint on the spine. The two representations of a zero-length contour should have the same fit.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cubicContours.ts
- size: function
- cause: degeneracy filtered for lines but not constant curves before fitting
- confidence: sure

## Arriving at a joint can return the opposite heading on a cubic with a collapsed end handle
- where: packages/geom/src/paths/arcRun.ts:108 (arcRun)
- scenario: Measure a unit line from (-1,0) to (0,0), then a cubic with x coordinates 0,0,0.4,0.4 and y=0, followed by another segment. Call `headingAt(run.joints[1], true)`. The arriving cubic ends at station 1.4, but subtracting its start station gives 0.3999999999999999 instead of 0.4. This yields a parameter just below 1. With the first derivative below the heading threshold, the cubic helper uses the negative second derivative direction only at exactly 1, so this lookup points left despite arriving from the left.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recorded joint station converted back to a rounded local distance
- confidence: sure

## Files read
packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts
<!-- done: 9 findings, files read: 13 -->
