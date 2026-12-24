## A knife chord passing through loop vertices leaves the loop eligible for cutting
- where: packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)
- scenario: On a 10 × 10 rectangle, start at (3,3), draw the loop through (7,3), (7,7), (3,7), and back to (3,3). Continue through (-1,-1) to (-1,5), then draw the chord through (3,5) and (7,5) to (11,5). The chord runs through the loop interior, but both intersections are chord vertices. The proper-interior-only segment test rejects both hits, so the loop reaches cutOutLoops, which inserts the whole loop into the region containing its first edge even though the loop extends into the other region. The loop should be left uncut.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutPolyline.ts
- size: function
- cause: interior-only segment tests miss crossings at polyline joints
- confidence: sure

## A reversal at the newest knife vertex leaves a doubled-back edge in the cut
- where: packages/geom/src/booleans/cutPolyline.ts:82 (firstReturn)
- scenario: Cut a 10 × 10 rectangle along (-1,5), (6,5), (4,5), (4,7), (11,7). When the cut reverses from (6,5) to (4,5), the spine consists of the entry and (6,5). firstReturn skips the sole spine segment, retaining the out-and-back excursion between (4,5) and (6,5). The returned closed pieces include this overlapping spur in their outlines, so stroking them draws a seam on top of the already shared cut. The spine should turn at (4,5) after removing the retraced edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutPolyline.ts
- size: function
- cause: the immediate predecessor segment is excluded even for overlaps
- confidence: sure

## A cut joint can snip a curve at a touch after a nearby crossing
- where: packages/geom/src/booleans/cutCrossings.ts:179 (probe)
- scenario: Snip the open path M(-1,1) Q(-0.5,-0.000025,0,0) L(1,1) with the cutter (-2,0), (0,0), (0,2). The quadratic crosses the horizontal arm at t ≈ 0.99995. Immediately before the cutter's joint the path is below the horizontal arm, and immediately after it is right of the vertical arm, so the joint is a touch. The backward probe crosses into the previous segment at t = 0.9999 without checking that segment's events, sees the path above the horizontal arm, and adds an extra snip at the touch.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/cutCrossings.ts
- size: function
- cause: the probe limits its step using the departing segment's events only
- confidence: sure

## Drawing the same knife loop twice returns overlapping pieces
- where: packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)
- scenario: Inside a rectangle from (0,0) to (10,10), trace (2,2), (6,2), (6,6), (2,6), (2,2) twice in succession without leaving the fill. splitLoops returns both copies and the proper-crossing filter accepts both. The second loop's bottom-edge midpoint has nonzero winding in the first inner piece. cutOutLoops moves the first inner contour into the new piece and leaves a reversed contour in the prior piece. Both pieces then fill (4,4) under nonzero. There should be one inner piece and one surrounding piece.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutPolyline.ts
- size: function
- cause: coincident loops pass the proper-crossing filter
- confidence: sure

## A single self-crossing nonzero contour bypasses fill resolution
- where: packages/geom/src/booleans/ringFill.ts:66 (resolveRingFill)
- scenario: Convert a nonzero polygon with SVG path M0 0 L8 8 L0 8 L8 0 Z using pathToMultiPolygon. The single-ring shortcut returns null, so the adapter returns one self-crossing shell. Its filled geometry consists of two triangular lobes, which need separate valid polygon shells. The equivalent evenodd input takes the resolution path.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/ringFill.ts
- size: line
- cause: the nonzero shortcut assumes a single ring cannot intersect itself
- confidence: sure

## Junction repair bridges a real gap between mesh triangles
- where: packages/geom/src/booleans/meshJunctions.ts:84 (junctionRings)
- scenario: Pass two float32 triangles to trianglesToPath. With X = 1000000, use (X,0), (X+10,0), (X,10) and (X+5,-0.0625), (X+4,-2), (X+6,-2). The triangles have a representable gap. The junction tolerance is 0.09375, so it inserts the lower triangle's tip into the upper triangle's horizontal edge. The union joins the triangles and covers (X+5,-0.03), which neither input covers.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/meshJunctions.ts
- size: design
- cause: coordinate-scale tolerance treats nearby disjoint vertices as shared junctions
- confidence: sure

## Files read

packages/geom/src/booleans/curvePieces.ts
packages/geom/src/booleans/curveShapes.fixtures.ts
packages/geom/src/booleans/curveTrace.ts
packages/geom/src/booleans/cutCrossings.ts
packages/geom/src/booleans/cutLoops.ts
packages/geom/src/booleans/cutPolyline.ts
packages/geom/src/booleans/cutRegions.ts
packages/geom/src/booleans/edgeCrossings.ts
packages/geom/src/booleans/faceArrangement.bench.ts
packages/geom/src/booleans/faceCycles.ts
packages/geom/src/booleans/glyphCell.fixture.ts
packages/geom/src/booleans/index.ts
packages/geom/src/booleans/meshJunctions.ts
packages/geom/src/booleans/meshOutline.ts
packages/geom/src/booleans/ops.ts
packages/geom/src/booleans/ringFill.ts
packages/geom/src/booleans/ringsToPath.ts
packages/geom/src/booleans/snipAtCrossings.ts
packages/geom/src/booleans/splitBySegment.ts
packages/geom/src/booleans/trianglesToPath.ts
packages/geom/src/booleans/vertexFans.ts

<!-- done: 6 findings, files read: 21 -->
