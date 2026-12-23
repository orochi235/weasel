## Resolving a crossing assigns one edge's color to the other edge
- where: packages/geom/src/tessellate/crossings.ts:312 (chainLoops)
- scenario: Fill the bow tie M0 0 L10 10 L0 10 L10 0 Z with red on the first two anchors and blue on the last two. Both diagonals are split at (5,5), with independent anchor pairs. A lobe switches diagonals at that point. The loop keeps only the outgoing piece's anchor pair, so interpolation along the incoming diagonal approaches the outgoing diagonal's color even though its own endpoints specify a constant color.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/crossings.ts, packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: one vertex attribute tuple per geometric junction
- confidence: sure

## Closing-point cleanup drops a real curve from the shared segment numbering
- where: packages/geom/src/tessellate/polyline.ts:235 (dropDuplicateClosingPoint)
- scenario: Use M0 0 L10 0 L0 0 C0.1 0 0.1 0.1 0 0 Z. At the default tolerance the final cubic flattens to one coincident endpoint. Cleanup removes both anchors at (0,0) and keeps only the preceding line's endpoint as closeAnchor. pathLengthTable builds the run from that result and loses the cubic controls. A tighter stroke flattening retains the cubic's interior points and distinguishes the two segments, so polylineAtCurve cannot use the default table to address the final curve. Exact length and segment identity should be independent of how the closing curve flattens.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/pathTable.ts, packages/geom/src/tessellate/atCurve.ts
- size: design
- cause: segment identity inferred from discarded flattened endpoints
- confidence: sure

## A positive stroke trim window disappears on a long run
- where: packages/geom/src/tessellate/trim.ts:102 (trimPolyline)
- scenario: On a straight run from (0,0) to (100000,0), retain the window from x = 50000 to x = 50000.03. These are ordinary world coordinates and the retained line can be visible under zoom. Passing insets 50000 and 49999.97 returns null because the remaining 0.03 is below the rounding threshold of about 0.048, even though both distances and their subtraction are resolved in doubles. The documented null condition is that the insets consume the run.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: full-run rounding threshold applied to valid window length
- confidence: sure

## Nonzero fill resolution can freeze on overlapping imported contours
- where: packages/geom/src/tessellate/crossings.ts:55 (nonzeroContours)
- scenario: Import a nonzero compound SVG path with thousands of overlapping closed shapes, for example rectangular outlines for adjacent pieces that share boundary stretches. A single contact sends all edges into resolve. Each boundary piece then evaluates windingBeside over the entire path, including distant pieces. A path of 10,000 rectangles can incur at least 1.6 billion edge tests even before cuts add more pieces. This runs synchronously on the fill tessellation path. The even-odd path already caps the same work and can fall back to stencil.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/crossings.ts, packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: unbounded all-edge winding scan per boundary piece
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

<!-- done: 4 findings, files read: 12 -->
