## Translated curved polylines use control points in the original coordinate frame
- where: packages/geom/src/tessellate/atCurve.ts:34 (polylineAtCurve)
- scenario: Pass a flattening of `M0 0 Q5 10 10 0` shifted 20 units along x and the length run from the original path. Segment 0 at t=0.5 should return (25, 5). It returns (15, 5) because the endpoints shift and the control stays at (5, 10). Chord selection also uses the distorted curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute controls combined with translated endpoints
- confidence: sure

## Marker trimming can erase a real segment on translated polylines
- where: packages/geom/src/tessellate/trim.ts:54 (nearVertex)
- scenario: Trim 1 unit from the start of the straight polyline with x coordinates 100000000, 100000010, and 100000020, all at y=0. The 9-unit distance between the cut and the middle vertex falls within the roughly 48-unit snapping radius. The retained line starts 10 units in, while the same polyline at the origin retains the requested 1-unit inset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coordinate magnitude used as proof of rounding error
- confidence: sure

## Importing polyline helpers from the public entry requires earcut
- where: packages/geom/src/tessellate/index.ts:8 (tessellate re-export)
- scenario: A consumer installs geom without its optional earcut peer and imports only extractPolylines from the entry whose documentation says the polyline half needs no earcut. Native ESM still links the fill tessellator's static earcut import and fails before the helper can run.
- evidence: read
- severity: medium
- fix: packages/geom/package.json, packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: shared ESM entry statically links optional fill dependency
- confidence: sure

## The even-odd work limit ignores cuts made by touching edges
- where: packages/geom/src/tessellate/crossings.ts:72 (resolveEvenOdd)
- scenario: Combine 250 rectangles with the same x span and stagger both ends of their y spans so every rectangle overlaps every other one. The 1000 edges pass the initial limit and have no proper crossings. The overlapping vertical sides then create 124500 contact cuts, with winding scans over 1000 edges per boundary piece and a weld scan comparing cut references on the same x coordinate. The documented work limit should send this input to the stencil.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: budget accounts for crossing cuts only
- confidence: sure

## Crossing vertices inherit the anchors of whichever edge the sweep visits first
- where: packages/geom/src/tessellate/crossings.ts:134 (cutAtCrossings)
- scenario: Give the two crossing diagonals of a bow tie different per-anchor colors, with both endpoints on each diagonal using the same color. The cut on the second diagonal shares the first diagonal's anchor interpolation, so its boundary piece acquires the wrong color at the crossing. The emitted vertex on each outgoing piece should use that piece's anchors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one node carries anchor metadata for both intersecting edges
- confidence: sure

## Contact cuts sample the touching contour's anchors
- where: packages/geom/src/tessellate/crossings.ts:207 (cutAt)
- scenario: Use same-winding rectangles colored red over [0,10] × [0,10] and blue over [10,15] × [2,5]. In the union boundary the piece starting at (10,5) runs up the red edge toward (10,10). Its first vertex uses the blue rectangle's anchor at (10,5), where the red edge's interpolation should apply.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: contact node reused with the other contour's anchor metadata
- confidence: sure

## A move-only contour can change a nonzero fill's interpolated colors
- where: packages/geom/src/tessellate/tessellate.ts:195 (tessellateNonzero)
- scenario: Tessellate a red square with an extra move to an interior point whose anchor is blue. The ring classification skips the move-only contour, but the fast path still passes it to Earcut as a singleton hole. Earcut inserts that point into the square's triangles as a Steiner vertex, so blue appears inside a square that should remain solid red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fast path uses all contour starts after filtering the rings
- confidence: sure

## A bare first curve gives its start and destination the same anchor ID
- where: packages/geom/src/tessellate/polyline.ts:151 (extractPolygon)
- scenario: Construct a PolygonPath command stream starting with Q to (10,0) through (5,10), which the command walker starts at (0,0). The implicit start and the Q destination both receive anchor 0. All subdivision points consequently have A === B, so pathLengthTable treats them as separate authored vertices and attaches copies of the original Q controls between them. The run should contain a single quadratic segment regardless of subdivision count.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/tessellate.ts, packages/geom/src/along/pathTable.ts
- size: design
- cause: implicit start collides with the first authored anchor
- confidence: sure

## A coarse flattening hides the exact point on a closed one-curve loop
- where: packages/geom/src/tessellate/atCurve.ts:28 (polylineAtCurve)
- scenario: Query t=0.5 on the first segment of `M0 0 C0 10 10 10 0 0 Z`, using its exact path length run and a polyline flattened at tolerance 20. The flattener emits only the coincident endpoints and drops the duplicate on close. The query returns (0,0) because it sees just one point, though the exact position is (3.75,7.5) and only the polyline measure should be zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single-point flattening treated as having no exact closing curve
- confidence: sure

## A distant contour can erase a small disjoint filled contour
- where: packages/geom/src/tessellate/crossings.ts:167 (contactTolerance)
- scenario: In one polygon's stored coordinates put a unit square at (0,0) and a 1024-unit square at (2000000000,0). The contact test sees opposite edges of the unit square as touching because of the distant square. The resolver then uses about 2 units of weld tolerance and collapses the entire unit square to a point. Both contours have representable coordinates and should fill independently.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/evenOdd.ts
- size: design
- cause: global bounds determine local welding tolerance
- confidence: sure

## Fractional endpoint filtering skips proper crossings outside contact tolerance
- where: packages/geom/src/tessellate/sweep.ts:67 (crossingParams)
- scenario: Close the bow tie with vertices (0,0), (1000000000,1000000000), (0,1.8), and (1.8,0). Its diagonals cross at about (0.9,0.9), but the long edge's fraction is 9e-10, so the sweep drops the cut. The relevant endpoints are about 1.27 units from the opposing edges, beyond the roughly 1-unit contact tolerance. With no vertex inserted at the crossing, the resolver cannot emit the two filled lobes with their shared tip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed parameter cutoff disagrees with spatial contact cutoff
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

<!-- done: 11 findings, files read: 11 -->
