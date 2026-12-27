## A snapped contact can make a boundary fragment lose its own edge's winding
- where: packages/geom/src/tessellate/boundary.ts:103 (windingBeside)
- scenario: Fill a square from (0,0) to (100,100) and a triangle below it with apex (1,-0.00000005) and base from (0.5,-1) to (1.5,-1). The apex is within the square's contact tolerance and cuts its bottom edge using the apex coordinates. The short fragment from (0,0) to the apex tilts slightly. Its original edge's far endpoint is about 0.000005 from the fragment's line, so the original edge fails the along test and the fragment disappears. The boundary cannot close. With another same-winding square overlapping the first away from the contact, the nonzero fallback can then draw the overlap twice. The local snap should preserve the short fragment and leave the other overlap resolved.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts
- size: design
- cause: winding compares the full source edge to its locally snapped fragment
- confidence: sure

## An explicitly closed fill loses one of its two authored colors at the join
- where: packages/geom/src/tessellate/tessellate.ts:196 (tessellateNonzero)
- scenario: Give the four anchors of M0 0 L10 0 L0 10 L0 0 Z different colors, including different colors for the move and final line endpoint. The two coincident samples reach Earcut as consecutive ring vertices. Earcut removes one from the triangulation, and splitJunctions sees no arriving sample to restore it. One of the two incident edges consequently uses the other edge's color at the join, even though each edge ends at a distinct authored anchor.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts
- size: function
- cause: coincident authored endpoints bypass arriving-sample bookkeeping
- confidence: sure

## A zero-length line can make a free curve end use joined-end flattening
- where: packages/geom/src/tessellate/polyline.ts:223 (extractPolygon)
- scenario: Flatten M-10 0 L0 0 Q50 .2 100 0 L100 0 as a wide stroke with offset 100 and tolerance 0.25. The final duplicate line has no ribbon segment, so the cap is still at the quadratic's end. Its mere presence sets endOpen to false. The flatness check accepts a single horizontal chord under the joined-end test, even though rotating the cap from the true tangent to the chord moves its offset ends about 0.4 units along the chord. The open-end check should still apply to the quadratic.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: endpoint classification counts commands with no drawable length
- confidence: sure

## Separated collinear segments are reported as contacts outside the contact tolerance
- where: packages/geom/src/tessellate/evenOdd.ts:146 (properCross)
- scenario: Use two width-100 rectangles with the same top and bottom y values, one ending at x = 0 and the other starting at x = 0.00000015. The gap is larger than either contour's approximately 0.0000001 tolerance, but the BVH grows both boxes and returns the pair. The distance tests reject contact, then the four zero orientations report a crossing. In an otherwise disjoint even-odd drawing with more than 1024 edges, this one false contact forces a stencil fan where the rings could have triangulated directly.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: orientation test accepts collinear segments without interval overlap
- confidence: sure

## One contact can make a large stack of disjoint rows stall nonzero tessellation
- where: packages/geom/src/tessellate/sweep.ts:27 (forEachCrossing)
- scenario: Build a compound nonzero path from 50,000 long horizontal strips with identical x ranges and separated y ranges, then add one rectangle sharing a short edge with the first strip. The contact sends the whole path through the resolver. The 100,000 horizontal edges alone make the sweep inspect roughly five billion pairs before rejecting y-disjoint ones, synchronously blocking a render even though almost none can meet. Pair enumeration should prune disjoint y ranges before visiting individual pairs.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/nearPairs.ts
- size: function
- cause: x-only sweep enumerates all x-overlapping pairs
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/boundary.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/junctions.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nearPairs.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/outlineEdges.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.bench.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 5 findings, files read: 16 -->
