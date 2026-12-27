## Collinear edges separated by more than the contact tolerance can count as touching
- where: packages/geom/src/tessellate/evenOdd.ts:146 (properCross)
- scenario: In an even-odd drawing, take rectangles with x ranges [-100, 0] and [0.00000015, 100.00000015] and y range [0, 10]. Each contour's tolerance is about 0.0000001. The grown boxes of their bottom edges overlap and all endpoint distances exceed the tolerance, but all four orientations are zero, so the edges count as touching. Add enough disjoint rectangles to exceed 1024 edges and this sends the otherwise clean rings through the stencil path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inclusive orientation test without a collinear overlap check
- confidence: sure

## A repeated closing anchor loses its own edge color on the simple fill path
- where: packages/geom/src/tessellate/tessellate.ts:196 (tessellateNonzero)
- scenario: Fill a triangle drawn as M(0,0) L(10,0) L(0,10) L(0,0) Z with a red initial anchor and blue final anchor. Contact detection skips the zero-length closing edge and treats its neighboring edges as ordinary neighbors. Earcut triangulates the nondegenerate triangle with one sample at (0,0), and the input has no arriving sample for splitJunctions. Consequently the first and last drawn edges share one color at that corner even though they terminate on different authored anchors.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/junctions.ts
- size: function
- cause: coincident endpoints are handed to triangulation without edge-specific samples
- confidence: sure

## Crossing detection compares hundreds of millions of disjoint pairs in a vertically stacked fill
- where: packages/geom/src/tessellate/sweep.ts:27 (forEachCrossing)
- scenario: Arrange 10,000 rectangles with identical x ranges in separate rows, with only the first two touching along one horizontal edge. That contact sends the entire default nonzero path through resolution. Every pair of horizontal edges reaches the inner loop's y rejection because all their x intervals coincide. Those edges alone account for about 200 million comparisons even though there are no proper crossings.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sweep bounds candidates on one axis only
- confidence: sure

## A zero-length line can make an open curve cap exceed the flattening tolerance
- where: packages/geom/src/tessellate/polyline.ts:223 (extractPolygon)
- scenario: Extract M(-10,0) L(0,0) Q(50,0.2 100,0) L(100,0) with offset 100 and flattenTolerance 0.25. The final zero-length line supplies no stroke edge, but makes endOpen false. The quadratic is accepted as one chord because the across-edge error estimate is about 0.201. At the cap, the offset along the chord from the true end tangent is about 0.4, exceeding 0.25. Removing the redundant final line makes the open-end check subdivide that curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open-end detection uses command adjacency rather than drawable neighbors
- confidence: sure

## Indexed boundary winding scans all the other rows above each stacked rectangle
- where: packages/geom/src/tessellate/boundary.ts:37 (boundaryPieces)
- scenario: Resolve a nonzero fill made from 10,000 same-width rectangles in separate vertical rows, with a single shared horizontal edge between the first two. At the midpoint of each bottom edge, the normal ray goes up through both horizontal edges of every higher row. Those crossings cancel in pairs, but the BVH still delivers about 100 million hits for bottom edges alone and windingBeside reads them individually. One local contact thus makes boundary classification quadratic even with the index and even after crossing detection has finished.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/crossings.ts
- size: design
- cause: full-ray winding enumeration for each piece across disjoint components
- confidence: sure

## Welding can pull apart edges that shared an exact endpoint
- where: packages/geom/src/tessellate/outlineEdges.ts:127 (weld)
- scenario: Put a unit contour's tip at (-0.00000005, 0), then have another unit contour and a 100-unit contour share their corner at (0,0). List the unit contours first. The earlier tip and small corner are kept as distinct nodes because their tolerances are about 0.000000001. When the large contour's copy of (0,0) is processed, its tolerance of about 0.0000001 makes the search accept the earlier tip before examining the exact match. Thus the two contours that met at (0,0) can be given different chain keys while the large contour is joined to a different tip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first eligible weld target can preempt an exact match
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
<!-- done: 6 findings, files read: 16 -->
