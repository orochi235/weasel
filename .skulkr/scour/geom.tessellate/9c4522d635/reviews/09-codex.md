## Boundary resolution can erase a thin contour when a distant contour is added

- where: packages/geom/src/tessellate/crossings.ts:168 (contactTolerance)
- scenario: Tessellate a nonzero compound path in a CAD view with a 10-unit-long, 0.0005-unit-wide rectangular feature near (0, 0) and a separate rectangle at x = 1000000. The compound extent makes the tolerance about 0.001. The thin rectangle's opposite sides trigger contact resolution, and welding merges its end vertices in pairs. The two long edges then cancel in the boundary calculation, so the feature disappears even when the view is zoomed into it. Tessellating the feature alone retains it.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/evenOdd.ts
- size: design
- cause: compound-path extent used as local topology tolerance
- confidence: sure

## Nonzero resolution loses one edge's anchor data at every boundary switch

- where: packages/geom/src/tessellate/crossings.ts:312 (chainLoops)
- scenario: Tessellate two overlapping, equally oriented rectangles with different per-anchor colors, one red and the other blue. At an exposed outline crossing, the cut on the red edge carries red anchors and the cut on the blue edge carries blue anchors. Chaining keeps only the outgoing edge's node, so the incoming edge reaches a vertex carrying the other rectangle's color. A fragment of a uniformly colored input edge acquires an unintended color ramp.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: edge-local anchor data collapsed into one vertex per boundary junction
- confidence: sure

## A single contact sends large nonzero artwork through an unbounded quadratic pass

- where: packages/geom/src/tessellate/crossings.ts:52 (nonzeroContours)
- scenario: Fill a compound nonzero outline with 10,000 disjoint rectangular tiles and move one tile so it touches one neighbor. One contact sends all approximately 40,000 edges into resolution, where each remaining boundary piece scans every original edge in windingBeside. This runs roughly 1.6 billion edge checks synchronously, even though almost all tiles are unrelated to the contact.
- evidence: read
- severity: medium
- size: design
- cause: whole-path resolution with a full scan per boundary piece
- confidence: sure

## A long discarded prefix can make a visible trim window vanish

- where: packages/geom/src/tessellate/trim.ts:104 (trimPolyline)
- scenario: Trim a 1,000,000-unit horizontal route with startInset = 999999.75 and endInset = 0. The remaining quarter-unit chord is representable in both double and float32 at that coordinate. The cutoff is about 0.477 units, so trimPolyline returns null and windowPolylines drops the entire run. The surviving chord should still be drawable, including when zoomed in at the end of the route.
- evidence: read
- severity: low
- size: function
- cause: degenerate-length cutoff proportional to the untrimmed run
- confidence: sure

## A flattened reversal can erase a nonempty curve trim

- where: packages/geom/src/tessellate/polyline.ts:184 (extractPolygon)
- scenario: Flatten `M0 0 Q11 0 10 0` at tolerance 1, then use a stroke trim from arc length 10.075 through the end. The control point is one unit from the chord, so the flattening keeps only x = 0 and x = 10. The real curve travels out to x = 121/12 before reversing. The trim starts on the outward leg and has a positive remaining arc length, but polylineAtCurve clamps its projected distance to the same value as the end, and windowPolylines draws nothing.
- evidence: read
- severity: low
- fix: packages/geom/src/flatten.ts, packages/geom/src/tessellate/atCurve.ts
- size: design
- cause: spatial flatness can discard a reversal required by pen-order queries
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nearPairs.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 5 findings, files read: 12 -->
