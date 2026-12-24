## Transforming an unbounded AABB through identity still loses its valid bounds
- where: packages/geom/src/3d/ray3.ts:68 (transformAabb)
- scenario: Transform a box that straddles the eye plane, then transform the returned all-space AABB through identity. The homogeneous corner transform evaluates zero times infinity, and the result has NaN bounds. The conservative all-space box should survive the second transform.
- evidence: read
- severity: medium
- fix: none outside where
- size: function
- cause: finite corner arithmetic applied to an unbounded box
- confidence: sure

## A closed move and coincident line poison anchor-length queries
- where: packages/geom/src/along/lengthTable.ts:289 (expandedBreaks)
- scenario: Build a table for SVG path `M 10 10 L 10 10 Z`. The extractor drops the repeated last point and saves its ID in closeAnchor. The remaining single point has no closing curve, so runLengths allocates only c[0]. The saved endpoint is assigned c[1], which is undefined and becomes NaN in bpLength. Its authored anchor length should be zero.
- evidence: read
- severity: medium
- fix: none outside where
- size: line
- cause: dropped-anchor lookup assumes an allocated closing edge
- confidence: sure

## An explicit return followed by a closed Bézier loop loses the loop
- where: packages/geom/src/along/pathTable.ts:55 (anchorRun)
- scenario: Measure `M 0 0 L 100 0 L 0 0 C 0 .25 .25 .25 0 0 Z`. Both controls are within the default 0.5 flattening tolerance of the coincident endpoints, so the cubic emits only its endpoint. Closing drops that endpoint and the explicit line's return to (0,0), keeping only the line's endpoint ID. anchorRun assigns the closing edge the line's controls, so the exact table omits the cubic loop and reports 200.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/polyline.ts
- size: design
- cause: exact segment reconstruction from flattened closing-point metadata
- confidence: sure

## Editing an exposed run changes query geometry without updating its lengths
- where: packages/geom/src/along/lengthTable.ts:92 (lengthTable)
- scenario: Build a table for the line from (0,0) to (10,0), then assign `table.runs[0].points = [0, 0, 20, 0]`. The assignment typechecks because the array of runs is readonly but each LengthRun has writable fields. The midpoint query at station 5 jumps to (10,0), while total stays 10. For a curve, making the edit before or after the first query also changes the answer because segmentArc caches its own copy. A table needs a consistent geometry snapshot, or an edit must refresh all derived state.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/positions.ts
- size: design
- cause: writable run geometry shares a table with cached measurements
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

<!-- done: 4 findings, files read: 19 -->
