## Applying identity to an unbounded AABB produces NaN bounds
- where: packages/geom/src/3d/ray3.ts:68 (transformAabb)
- scenario: Project a box that crosses the eye plane, yielding the documented fully infinite AABB. Pass that result through transformAabb again with identity. The corner products include zero times infinity and the homogeneous coordinates become NaN, so the second result has NaN bounds instead of preserving the unbounded box.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: finite-corner arithmetic on unbounded input
- confidence: sure

## Anchor-range endpoint jumps across a segment given no share of that range
- where: packages/geom/src/along/lengthTable.ts:182 (lengthAtSegmentFraction)
- scenario: For the existing after-Z fixture M0 0 L10 0 L10 10 Z L20 20, the last line is deliberately assigned zero segments in the anchor range. Fractions approaching 1 give lengths approaching the end of the triangle at about 34.14, but fraction 1 gives about 62.43, the end of the excluded line. The endpoint of the closing edge needs its run-local length even though both lengths have the same global anchor ID.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: global anchor lookup at a run-local endpoint
- confidence: sure

## Closing a repeated point creates a NaN anchor length
- where: packages/geom/src/along/lengthTable.ts:290 (expandedBreaks)
- scenario: Parse M5 5 L5 5 Z and build its pathLengthTable. Polyline extraction drops the duplicate and records closeAnchor 1. The one-point run with a straight close only has c[0], so c[1] supplies undefined and lengthAtAnchor(table, 1) returns NaN instead of 0.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing length entry for collapsed closing edge
- confidence: sure

## Two consecutive returning curves can lose the second curve from the exact table
- where: packages/geom/src/along/pathTable.ts:44 (anchorRun)
- scenario: Draw M0 0 Q0.01 0 0 0 Q0.02 0 0 0 Z. Both quadratics flatten to their coincident endpoints at default tolerance, and the polyline close drops both endpoints while retaining only the first dropped anchor in pen order. The table recovers the first quadratic's controls but never sees the second, so total is about 0.01 instead of 0.03.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: exact segments reconstructed from lossy flattened topology
- confidence: sure

## An automatically numbered run can lose its entire anchor range after explicit numbering
- where: packages/geom/src/along/lengthTable.ts:233 (anchorBreakpoints)
- scenario: Pass two open lines to lengthTable, the first of length 10 with anchorA and anchorB both [10, 11], the second of length 10 with metadata omitted. The second is initially numbered [2, 3] from the vertex count and then both IDs clamp to 11. It should continue from the preceding explicit numbering, but segments reports 1 and the second line gets no share.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: implicit numbering advances by vertices instead of preceding anchor IDs
- confidence: sure

## A table's publicly writable run can disagree with its own length and cached curve
- where: packages/geom/src/along/lengthTable.ts:37 (LengthTable)
- scenario: Create a table for a line from (0,0) to (10,0) and replace table.runs[0].points with [0,0,20,0]. The assignment typechecks because the array is readonly but its LengthRun elements are mutable. The query at length 5 now returns x=10 while total remains 10. For a curved segment, querying before the replacement can also preserve stale coordinates in the lazy arc cache.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: writable public records used with cached derived geometry
- confidence: sure

## A reversing curve can return the departing direction at the point of reversal
- where: packages/geom/src/along/positions.ts:45 (pointOnSegment)
- scenario: Use the quadratic from (0,0) through (16,0) back to (0,0). Read the length at t=0.5 with lengthAtCurve and sample that station. At the stationary reversal bezierDirection returns null and tangentNear reads the same curve's end direction, (-1,0). The direction of arrival at the sampled station is (+1,0), as a caller orienting a marker by the documented arriving tangent expects.
- evidence: read
- severity: low
- fix: packages/geom/src/along/bezier.ts
- size: function
- cause: stationary interior points use an endpoint tangent fallback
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

<!-- done: 7 findings, files read: 19 -->
