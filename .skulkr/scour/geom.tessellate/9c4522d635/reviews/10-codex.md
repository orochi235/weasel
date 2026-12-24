## Nonzero fill resolution can freeze on a path with a single local overlap
- where: packages/geom/src/tessellate/crossings.ts:252 (boundaryPieces)
- scenario: A compound nonzero SVG path contains 5,000 small disjoint squares and one additional square overlapping just one of them. The overlap takes the entire path into the resolver. Even the untouched squares are split into pieces and each piece scans all roughly 20,000 original edges for winding, amounting to roughly 400 million edge visits for one local edit. The unaffected contours should retain the fast ring path, or the winding queries should avoid scanning unrelated edges.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/crossings.ts
- size: design
- cause: global all-edges winding scan per boundary piece
- confidence: sure

## Nonzero resolution scales with the square of the input even when coincident contours add no cuts
- where: packages/geom/src/tessellate/crossings.ts:157 (cutAtContacts)
- scenario: Merge thousands of identical rectangular outlines into one compound path, as can happen when flattening stacked duplicate shapes. Each matching edge box overlaps every duplicate, so the contact pass visits quadratically many pairs even though the edges already share their endpoints and add zero cuts. The nonzero fill is one rectangle, but the synchronous resolver processes all duplicate pairs before drawing it.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/crossings.ts
- size: design
- cause: coincident edges retain multiplicity through pair enumeration
- confidence: sure

## Dropping a repeated closing point can erase a real Bézier from the exact length table
- where: packages/geom/src/tessellate/polyline.ts:235 (dropDuplicateClosingPoint)
- scenario: Build `M0 0 L10 0 L0 10 L0 0 Q0.4 0 0 0 Z`. At the default 0.5 tolerance the final quadratic appends just its endpoint. The duplicate-removal loop then drops both endpoints at the origin and records the preceding line's anchor as closeAnchor. `pathLengthTable` uses that anchor to recover controls, finds a straight line, and reports no length for the quadratic's 0.4-unit out-and-back excursion. A finer stroke flattening still has the excursion, so curve positions used for trimming omit a segment present in the rendered outline.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/pathTable.ts, packages/geom/src/tessellate/polyline.ts
- size: design
- cause: exact curve recovery depends on which endpoints survive flattening
- confidence: sure

## Trimming can erase a positive-length visible stroke window
- where: packages/geom/src/tessellate/trim.ts:102 (trimPolyline)
- scenario: Use the stroke trim window on a line from (0, 0) to (100000, 0), keeping lengths 0 through 0.04. `windowPolylines` computes a positive window, but `trimPolyline` returns null because 0.04 is less than the roughly 0.048 rounding allowance computed from the original run. The trimmed segment should remain drawable, including when zoomed in near the start.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/trim.ts
- size: function
- cause: whole-run relative rounding allowance used as minimum visible length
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
