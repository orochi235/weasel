## Rebuilding a crossing copies one edge's anchor colors onto the other edge
- where: packages/geom/src/tessellate/crossings.ts:134 (cutAtCrossings)
- scenario: Tessellate an even-odd bow tie with a red first diagonal and a blue second diagonal. Both cuts share the same node and anchor tuple, computed from the edge visited first. Every emitted copy of the crossing therefore takes that diagonal's color, including the endpoint used when interpolating along a piece of the other diagonal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared coordinates and per-edge anchor data stored in one node
- confidence: sure

## Translating a touching compound path can erase a separate filled contour
- where: packages/geom/src/tessellate/crossings.ts:173 (contactTolerance)
- scenario: Place two adjacent 100-by-100 rectangles that share an edge alongside a separate rectangle 10 units wide and 0.0005 units high, with its base at y = 0. Keep their coordinates near zero and the narrow rectangle survives boundary rebuilding. Translate the coordinates by 1e6 on x and the weld tolerance becomes about 0.001. The narrow rectangle's top and bottom corners weld together at both ends, so its two remaining opposite edges cancel and the contour disappears during rebuilding. The shift leaves both its x endpoints and its y separation distinct in Float32.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/evenOdd.ts
- size: function
- cause: contact tolerance scales with distance from coordinate origin
- confidence: sure

## A shared crossing can make nonzero fill spend quadratic time in the number of cuts
- where: packages/geom/src/tessellate/crossings.ts:187 (weld)
- scenario: Tessellate a nonzero compound path with many narrow triangular wedges whose long edges pass through a common center, as in repeated rotated triangles. With N distinct diameters crossing there, the sweep records order N squared cuts at that point. Weld stores both references from every cut pair and compares every pair in the resulting dense cluster, even for identical coordinates, taking order N to the fourth work on the synchronous tessellation path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pairwise weld scans repeated coincident nodes
- confidence: sure

## Curve placement translates endpoints but leaves Bézier controls behind
- where: packages/geom/src/tessellate/atCurve.ts:34 (polylineAtCurve)
- scenario: Use a length run for the quadratic from (0,0) via (5,10) to (10,0) with a flattening translated 100 units on x, as the function documents supporting. At t = 0.5 the function reports (55,5) instead of (105,5), because the endpoints come from the translated flattening while the control is still (5,10). It also projects the misplaced point to compute the polyline length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed coordinate frames for Bézier control and endpoints
- confidence: sure

## Curve placement ignores a curved closing segment on a one-point flattening
- where: packages/geom/src/tessellate/atCurve.ts:28 (polylineAtCurve)
- scenario: Pass a closed length run with one anchor at (0,0) and a quadratic closing control (0.4,0), together with its one-point flattening at tolerance 0.5 after dropping the coincident closing endpoint. The length table supports a curved one-anchor closed run. At segment 0, t = 0.5, the function returns (0,0) instead of the curve point (0.2,0). The flattened measure should still be zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closing segment omitted whenever there is only one flattened point
- confidence: sure

## Repeated close commands can drop multiple authored anchors
- where: packages/geom/src/tessellate/polyline.ts:129 (createContourBuilder.close)
- scenario: Extract a contour with M(0,0), L(10,0), L(0,10), L(0,0), L(0,0), Z, Z. The first Z saves closeAnchor 4 and removes the duplicate point. The second Z removes anchor 3 and replaces closeAnchor with 3. Repeated Z leaves the pen in the same place and should preserve the contour and closeAnchor from the first Z.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close mutates an already closed contour
- confidence: sure

## Trim snaps an exact inset to a different vertex at large coordinates
- where: packages/geom/src/tessellate/trim.ts:56 (nearVertex)
- scenario: Trim 9.75 units from the start of [(1000000,0),(1000010,0),(1000010,10)]. The sample is (1000009.75,0), a representable Float32 point four steps away from the corner. The roughly 0.477 distance threshold removes the sample and the remaining horizontal leg. The same trim after shifting the polyline to the origin leaves the 0.25-unit leg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coordinate-scaled snap radius exceeds the actual rounding error
- confidence: sure

## Trim drops positive-length runs shorter than its fixed epsilon
- where: packages/geom/src/tessellate/trim.ts:95 (trimPolyline)
- scenario: Trim 2e-10 units from the start of a straight run 1e-9 units long, with no end inset. The operation leaves a positive 8e-10-unit ribbon, but the fixed world-unit cutoff returns null. The same cutoff in sampleAt also makes any cut inside a chord at or below that length use the chord's start instead of the requested position, even if the retained run is long.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute epsilon used as a minimum retained length
- confidence: sure

## The public polyline exports require the optional triangulation dependency at import time
- where: packages/geom/src/tessellate/index.ts:8 (tessellate re-export)
- scenario: Install geom without optional peers and use native ESM to import extractPolylines from @weasel-js/geom/tessellate. Module loading follows the static tessellate re-export to the external earcut import and fails before extractPolylines can run. The entry describes its polyline half as independent of earcut.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts, packages/geom/tsup.config.ts, packages/geom/package.json
- size: design
- cause: eager ESM dependency through a shared entry point
- confidence: sure

## The sweep skips proper intersections near a long edge's endpoint
- where: packages/geom/src/tessellate/sweep.ts:68 (crossingParams)
- scenario: Use opposite sides (0,0)–(100,100) and (-1,1.00000016)–(0.00000016,0) in a bow-tie contour. The intersection is approximately (8e-8,8e-8), strictly inside both edges, but its fraction along the first is about 8e-10 and the sweep drops it. The endpoint-to-edge distances are about 1.13e-7, outside the contact tolerance of 1.01e-7, so the contact pass cannot supply the missing cut. Boundary reconstruction never gets a node where the edges really cross.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/crossings.ts
- size: function
- cause: fixed fractional endpoint exclusion disagrees with contact distance
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 10 findings, files read: 11 -->
