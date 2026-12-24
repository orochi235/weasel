## Closing a point-only contour leaves its final anchor length undefined
- where: packages/geom/src/along/lengthTable.ts:290 (expandedBreaks)
- scenario: Build the table of SVG path M0 0 L0 0 Z. Polyline extraction drops the repeated endpoint and records its anchor as closeAnchor. The single remaining point has no closing segment, so c has only c[0]. The closing breakpoint reads c[1], becoming NaN in bpLength. lengthAtAnchor(table, 1) should return 0 for that authored anchor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing-anchor lookup assumes a closing segment exists
- confidence: sure

## Segment-fraction sampling jumps across a final draw command after Z
- where: packages/geom/src/along/lengthTable.ts:182 (lengthAtSegmentFraction)
- scenario: Use the existing test path M0 0 L10 0 L10 10 Z L20 20. The last line intentionally has no share of the anchor range. Fractions approaching 1 sample the triangle's closing edge and approach its end at about 34.14. At exactly 1, the global lookup of anchor 3 instead takes the last line's endpoint at about 62.43. The last query of the triangle's segment range should land at the triangle's end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global anchor lookup resolves a run-local endpoint to a later duplicate
- confidence: sure

## Exact length reconstruction loses consecutive small curves returning to the close point
- where: packages/geom/src/along/pathTable.ts:43 (anchorRun)
- scenario: Build a table for M0 0 Q0.25 0 0 0 Q0 0.25 0 0 Z. At default flattening tolerance each quadratic contributes only its endpoint. Closing drops both coincident endpoints and remembers only the first dropped anchor in drawing order. The length table rebuilds only the first quadratic, measuring 0.25 instead of the two curves' combined 0.5. The second curve also has no curve position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exact segment reconstruction uses lossy flattened contour topology
- confidence: sure

## A curved segment can miss its exact endpoint at the table's endpoint station
- where: packages/geom/src/along/positions.ts:62 (arcParam)
- scenario: Make a 2D table with an initial run of length 100000000, then a quadratic from (0,0) through (0,0) to (0,0.1). Query at table.total. Subtracting the prior run's station yields about 0.099999994, below the quadratic lookup's own total. The query therefore evaluates the curve before its end, even though it was given the exact station for the end.
- evidence: read
- severity: low
- fix: packages/geom/src/along/curvePosition.ts
- size: function
- cause: cumulative station subtraction precedes exact endpoint handling
- confidence: sure

## Translating dense affine-fit samples can make distinct points count as coincident
- where: packages/geom/src/affineFit.ts:29 (fitAffine)
- scenario: Fit identical input and output streams of 100000 samples evenly cycling through the four corners of a square with x and y each equal to 1000000000 plus or minus 1/32. These are representable doubles, including as local path coordinates plus a large world origin as in pathMapFor. Centering gives an RMS spread of about 0.044, but the coincidence threshold is about 0.126, so the public fit returns null. The same square centered at zero returns identity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincidence threshold grows with sample count and absolute origin
- confidence: sure

## A conservative half-space query can discard a box exactly on its plane
- where: packages/geom/src/bvh/bvhQuery.ts:120 (notOutside)
- scenario: Insert the point box at (100000000,-100000000,-0.000000001) into a 3D BVH. Query with normal (1,1,1) and offset 0.000000001. The offset cancels the z term exactly and x cancels y, so the point is on the included boundary. Adding the offset to x first loses it, and after y and z are added the support value is negative. The query prunes the item.
- evidence: read
- severity: low
- fix:
- size: function
- cause: support sum treats rounding error as a definite outside result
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

<!-- done: 6 findings, files read: 19 -->
