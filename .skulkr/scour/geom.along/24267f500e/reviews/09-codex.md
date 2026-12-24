## A collapsed closed path assigns NaN length to its last anchor
- where: packages/geom/src/along/lengthTable.ts:290 (expandedBreaks)
- scenario: Build a path with M(10,10), L(10,10), Z and call pathLengthTable. The extractor drops the repeated point and records its closing anchor. The one-point straight run has no wrap, leaving only c[0]. expandedBreaks reads c[1] for the dropped anchor. lengthAtAnchor(table, 1) and lengthAtSegmentFraction(table, 1) return NaN instead of 0.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/lengthTable.ts
- size: line
- cause: assuming a dropped anchor always has a measurable wrap
- confidence: sure

## Editing a table's exposed runs leaves its length and curve caches stale
- where: packages/geom/src/along/lengthTable.ts:41 (LengthTable)
- scenario: Build a straight table from [0,0,10,0], then set table.runs[0].points = [0,0,20,0]. The assignment typechecks. pointAtLength(table, 5) now gives (10,0), while total still says 10. For a curved segment, editing controls after the first query can leave the result using the previous controls indefinitely. The table needs immutable run data or an edit operation that refreshes the measurements.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/lengthTable.ts
- size: design
- cause: writable run records share a table with derived state
- confidence: sure

## The tangent at an exact reversal can point along the departing branch
- where: packages/geom/src/along/positions.ts:49 (pointOnSegment)
- scenario: Build an open quadratic from (0,0) through (2,0) back to (0,0). Use lengthAtCurve with t = 0.5 to get the distance to the turn, then pass it to pointAtLength. The lookup returns the exact panel boundary t = 0.5 and bezierDirection sees a zero derivative. tangentNear then tests the same segment at t = 1 and returns (-1,0). The documented arriving tangent is (+1,0).
- evidence: read
- severity: medium
- fix: packages/geom/src/along/positions.ts, packages/geom/src/along/bezier.ts
- size: function
- cause: fallback samples the far endpoint instead of the one-sided tangent
- confidence: sure

## Curve spans can end short of a segment boundary
- where: packages/geom/src/along/curvePosition.ts:76 (paramAt)
- scenario: Take a run of length 1024 followed by a straight quadratic in a separate run, with x coordinates 0, 0.15, 0.3. End a curveSpan at table.total. Subtracting 1024 from the rounded cumulative end yields about 0.2999999999999545, below the standalone curve lookup's length of about 0.3. The endpoint can therefore be returned with t below 1. pointAtLength uses the same endpoint inversion and can skip the endpoint direction fallback on a curve with a retracted handle.
- evidence: read
- severity: low
- fix: packages/geom/src/along/curvePosition.ts, packages/geom/src/along/positions.ts
- size: function
- cause: cumulative endpoints are passed to the interior solver without pinning their parameters
- confidence: likely

## A short curve at a closed seam disappears from the exact length table
- where: packages/geom/src/along/pathTable.ts:55 (anchorRun)
- scenario: Measure M0 0 L10 0 L0 0 Q0.25 0 0 0 Z. At the default 0.5 flattening tolerance, the quadratic contributes just its endpoint. Closing-point deduplication removes both trailing copies of (0,0) and retains only the first dropped anchor, which belongs to the line. anchorRun attaches that line's null controls to the wrap and silently loses the quadratic. The table measures 20 instead of 20.25 and cannot address the lost segment by curve position.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/pathTable.ts
- size: design
- cause: exact segment topology is reconstructed from tolerance-dependent deduplicated output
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

<!-- done: 5 findings, files read: 19 -->
