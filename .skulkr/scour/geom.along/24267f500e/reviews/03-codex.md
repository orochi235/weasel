## The 3D point query accepts 2D tables and silently drops the z geometry
- where: packages/geom/src/3d/along3.ts:13 (pointAtLength)
- scenario: Pass a 2D table from pathLengthTable to the 3D query alongside tables from lengthTable3. Both have the same declared type, and the accidental 2D table silently returns points and tangents on z = 0. The dimension-specific entry point should require a 3D table or explicitly document 2D lifting.
- evidence: read
- severity: low
- fix: packages/geom/src/along/lengthTable.ts
- size: design
- cause: dimension is erased in the table type
- confidence: sure

## A zero-width rectangle can pass the interior overlap test
- where: packages/geom/src/box.ts:76 (rectsOverlap)
- scenario: Compare rectBetween(5, 2, 5, 8), from a vertical drag, with a rectangle spanning (0, 0) to (10, 10). All four inequalities pass even though the first rectangle has empty interior.
- evidence: read
- severity: medium
- size: line
- cause: missing positive extent checks
- confidence: sure

## Affine fitting discards the shear of a thin noncollinear point set
- where: packages/geom/src/affineFit.ts:33 (fitAffine)
- scenario: Fit the triangle (0,0), (1000,0), (0,0.001) to (0,0), (1000,0), (1,0.001). A uniquely determined shear maps all three exactly, but the determinant cutoff selects a similarity and leaves a visible residual.
- evidence: read
- severity: low
- size: function
- cause: fixed covariance threshold conflates thin geometry with collinearity
- confidence: sure

## A large single polyline throws while appending its anchor breakpoints
- where: packages/geom/src/along/lengthTable.ts:257 (anchorBreakpoints)
- scenario: Build a length table for one imported contour with 200,000 vertices, or pass a dense sampled trajectory of that size to lengthTable3. The two spread calls pass one argument per anchor, exceeding V8's call argument capacity and throwing before the table can be returned.
- evidence: read
- severity: medium
- size: function
- cause: unbounded argument spread
- confidence: sure

## A drawing command after close can overwrite the preceding closing-edge station
- where: packages/geom/src/along/lengthTable.ts:249 (anchorBreakpoints)
- scenario: Build the table for SVG path M0 0 L10 0 Z L20 0. The synthetic closing anchor is numbered 2 at length 20, then the next run's reused start is raised to 2 and its authored endpoint is also 2 at length 40. The second run contributes zero segments and lengthAtSegmentFraction(table, 1) can jump from lengths approaching 20 straight to 40, skipping the final drawn segment.
- evidence: read
- severity: medium
- size: design
- cause: synthetic closing index collides with authored endpoint
- confidence: sure

## A short closed Bézier loop can disappear from the path length table
- where: packages/geom/src/along/pathTable.ts:55 (anchorRun)
- scenario: A closed path made from one cubic returning to its start, scaled small enough for the default flattening tolerance to approximate the cubic by its endpoint alone, leaves one point and a closeAnchor after the duplicate endpoint is dropped. The n >= 2 guard discards the closing controls, so lengthTable's curved single-anchor support sees a stationary point and reports zero length.
- evidence: read
- severity: medium
- size: line
- cause: guard uses flattened point count for closing curve
- confidence: likely

## An initial stationary subpath masks the start of the first drawn segment
- where: packages/geom/src/along/positions.ts:17 (pointAtLength)
- scenario: Measure separate subpaths M0 0 L0 0 M100 0 L110 0. pointAtLength(table, 0) returns the stationary point at x=0 and a zero tangent, while curveSpan for the full length starts at x=100 heading right and every positive station lies on that second run.
- evidence: read
- severity: medium
- size: function
- cause: run selection checks segment count instead of positive length
- confidence: sure

## A valid zero-distance AABB hit can reconstruct a NaN point
- where: packages/geom/src/3d/ray3.ts:100 (pointOnRay)
- scenario: Use the documented infinite-direction case, with ray origin inside the box and direction (Infinity, 0, 0). intersectRayAabb returns 0, the only finite station by its contract, but pointOnRay with that returned station gives NaN for x instead of the origin.
- evidence: read
- severity: low
- size: line
- cause: zero station multiplies infinite direction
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

<!-- done: 8 findings, files read: 19 -->
