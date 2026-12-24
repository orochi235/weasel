## A dropped straight closing endpoint produces a NaN anchor length
- where: packages/geom/src/along/lengthTable.ts:290 (expandedBreaks)
- scenario: pathLengthTable for M0 0 L0 0 Z receives a one-point closed polyline with closeAnchor 1. wraps is false, so cum contains only index 0. The dropped anchor reads cum[1], which becomes NaN in the breakpoint table. lengthAtAnchor(table, 1) should return 0.
- evidence: read
- severity: medium
- size: line
- cause: dropped endpoint indexed beyond cumulative lengths
- confidence: sure

## The closing-edge fraction can jump past a pen lift
- where: packages/geom/src/along/lengthTable.ts:191 (lengthAtSegmentFraction)
- scenario: For the command stream M0 0 L10 0 L10 10 Z L20 20, the closed triangle has three segments and the resumed run has no share of the segment range. At fraction 1, the lookup selects the triangle and passes its synthetic end anchor 3 to the global lookup. Anchor 3 is also the authored endpoint of the resumed line, so the result includes that line's length. The fraction should reach the triangle's end, consistent with the documented zero share and the limit from below.
- evidence: read
- severity: medium
- size: function
- cause: run-local interpolation uses global lookup over colliding anchors
- confidence: sure

## Automatic anchor numbering can collapse an entire run after explicit anchors
- where: packages/geom/src/along/lengthTable.ts:248 (anchorBreakpoints)
- scenario: Supply a two-point run with anchorA and anchorB both [10, 11], followed by a two-point run without anchor metadata. The second run is documented to number its points on from the preceding run, but it is assigned [2, 3]. Both are clamped to 11, so segments omits the second line and lengthAtAnchor(table, 11) resolves to the end of the second run.
- evidence: read
- severity: medium
- size: function
- cause: implicit anchor counter advances by point count alone
- confidence: sure

## A small returning curve disappears from the exact length table
- where: packages/geom/src/along/pathTable.ts:44 (anchorRun)
- scenario: In M0 0 L10 0 L0 0 Q0.0625 0 0 0 Z, the quadratic fits within default flattening tolerance and contributes only its endpoint to the flattened polyline. Closing drops both trailing points at the origin and retains only the earlier line's anchor as closeAnchor. anchorRun therefore measures the two lines and omits the quadratic's nonzero 0.0625 arc length and its curve position.
- evidence: read
- severity: medium
- size: function
- cause: exact segment recovery depends on anchors surviving flattening
- confidence: sure

## Identity widens a partially unbounded AABB on its finite axes
- where: packages/geom/src/3d/ray3.ts:68 (transformAabb)
- scenario: Apply the identity matrix to an AABB with x and z spanning [-1, 1] and y spanning [-Infinity, Infinity], as in the axis-unbounded boxes kernel3d snap reach handles. The corner evaluation makes w NaN through 0 times Infinity. The sign check returns an all-infinite box on the next corner. Identity should preserve the finite x and z bounds.
- evidence: read
- severity: low
- size: function
- cause: corner evaluation multiplies zero coefficients by infinite coordinates
- confidence: sure

## At a cubic cusp the tangent can come from the far endpoint
- where: packages/geom/src/along/positions.ts:49 (pointOnSegment)
- scenario: Build a one-segment cubic from (0,0) through (2,2) and (0,2) to (2,0). Query pointAtLength at lengthAtCurve(table, { run: 0, segment: 0, t: 0.5 }). The station is at an exact lookup step boundary with zero derivative. tangentNear starts by querying that same curve at t=1, producing a down-right tangent. The arriving tangent at the cusp points along positive y.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/bezier.ts
- size: function
- cause: stationary interior point uses the segment's endpoint tangent
- confidence: sure

## Adding a move-only subpath replaces the point at zero length
- where: packages/geom/src/along/positions.ts:25 (pointAtLength)
- scenario: With M10 20 M30 40 both runs occur at pen length zero. The main search skips both singletons, and the fallback returns (30,40). The documented earlier-run tie rule gives (10,20). Changing the first move to M10 20 L10 20 introduces no distance but changes the result to (10,20).
- evidence: read
- severity: low
- size: function
- cause: singleton fallback scans runs in reverse
- confidence: sure

## Editing an exposed length-table run leaves its cumulative lengths stale
- where: packages/geom/src/along/lengthTable.ts:37 (LengthTable)
- scenario: Build a table for a straight segment from (0,0) to (10,0). Assign table.runs[0].points = [0,0,20,0], which the public type allows. pointAtLength(table, 5) now returns (10,0) while total stays 10 and lengthAtCurve still uses the old segment length. The API needs to prevent changing the geometry behind the measured table or keep its queries consistent with the edit.
- evidence: read
- severity: medium
- size: design
- cause: mutable run properties expose the geometry behind cached lengths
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
