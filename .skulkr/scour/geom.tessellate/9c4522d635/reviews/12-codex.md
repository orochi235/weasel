## A near contact can make an unrelated nonzero bow tie disappear
- where: packages/geom/src/tessellate/boundary.ts:105 (windingBeside)
- scenario: Fill a nonzero compound path containing the square `M0 0H100V100H0Z`, an exterior triangle `M20 -0.00000009L10 -10H30Z`, and a separate bow tie `M200 0L210 10V0L200 10Z`. The triangle tip is inside the square edge's contact tolerance, so it cuts the edge into two slightly tilted pieces. For both pieces, one endpoint of the original square edge is farther than the tolerance from the piece's infinite line. Neither piece counts its own edge in `along`, so the square's loop fails to close. The global fallback sends the original rings to triangulation, which drops the bow tie for having signed area zero. Both bow tie lobes should fill.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts, packages/geom/src/tessellate/crossings.ts
- size: design
- cause: contact cuts change piece geometry while side classification still tests the uncut edge, and one incomplete loop forces a global fallback
- confidence: sure

## An explicitly closed color edge loses one of its endpoint colors
- where: packages/geom/src/tessellate/tessellate.ts:197 (tessellateNonzero)
- scenario: Fill `M0 0L10 0L0 10L0 0Z` with different per-anchor colors at the first and last authored anchors. The last line should blend into the last anchor's color and the first line should start with the first anchor's color. The contact-free path passes the duplicate position to earcut with no arrival sample. Its single nondegenerate triangle can use only one of the two coincident anchors for both edges, giving at least one edge the wrong endpoint color. A boundary rebuilt by the resolver can represent those two samples separately.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/junctions.ts
- size: function
- cause: the direct triangulation path omits arrival samples at geometrically duplicate anchors
- confidence: sure

## Repeated even-odd outlines exhaust the work budget before their edges are combined
- where: packages/geom/src/tessellate/crossings.ts:58 (resolveEvenOdd)
- scenario: Combine 257 identical copies of a four-edge rectangle into a single even-odd path. The rectangle is the entire fill and resolution has just four distinct edges and no cuts. Counting the original 1,028 edges rejects it before `edgesOf` combines those copies, forcing a stencil pass and emitting 514 fan triangles in place of two fill triangles. The documented budget describes the work of resolving the boundary.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/outlineEdges.ts
- size: function
- cause: the work estimate uses raw edge count before edge coalescing
- confidence: sure

## One touching pair can make a column of otherwise disjoint regions take quadratic time to fill
- where: packages/geom/src/tessellate/sweep.ts:27 (forEachCrossing)
- scenario: Adapt the tessellation benchmark's 10,000-region compound path to one column of width-10 rectangles, spaced 20 units apart vertically, and keep its one extra rectangle sharing an edge with the first. The shared edge triggers nonzero boundary resolution for the entire path. The 20,000 horizontal edges alone contribute about 200 million inner-loop visits because they span the same x interval. The y rejection occurs inside that loop, even though only nearby regions can meet.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts, packages/geom/src/tessellate/nearPairs.ts
- size: function
- cause: the crossing sweep enumerates pairs by one-axis overlap before checking the other axis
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

<!-- done: 4 findings, files read: 16 -->
