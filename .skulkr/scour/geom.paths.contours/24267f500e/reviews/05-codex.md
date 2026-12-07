## A repeated endpoint erases the heading of a nonzero run
- where: packages/geom/src/paths/arcRun.ts:110 (arcRun)
- scenario: A run through (0,0), (10,0), (10,0) has length 10, but headingAt(10) selects the final zero-length segment and returns (0,0) instead of following the only direction of travel, (1,0). The symmetric leading duplicate breaks headingAt(0, true).
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: zero-length segments participate in heading lookup
- confidence: sure

## Bending across a spine corner inserts a diagonal across the offset jump
- where: packages/geom/src/paths/bendAlongPath.ts:99 (appendBent)
- scenario: Bend a 100×20 rectangle along M0 0 L50 0 L50 50 with the default baseline and tolerance. At station 50 the rectangle's top edge jumps from (50,-10) on the horizontal leg to (60,0) on the vertical leg because the normal switches immediately. The continuous cubic fit bridges the jump and cannot stay within the advertised 0.5 units of the intended bend. The same sampling also bridges physical gaps between spine subpaths.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: fitting a discontinuous warp as one continuous curve
- confidence: sure

## Changing the builder origin moves an implicit first anchor
- where: packages/geom/src/paths/builder.ts:75 (setOrigin)
- scenario: new PathBuilder().lineTo(100,0).setOrigin(50,0).build() keeps the explicit endpoint at (100,0) but moves the implicit start from (0,0) to (50,0). The command walker starts at the stored (0,0), and drawnBoundsOf adds the path origin to that start. Auto-origin can do the same on far-away endpoints.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: only explicit coordinates are rebased
- confidence: sure

## Rectangle fast path returns signed dimensions as a bounding box
- where: packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)
- scenario: rectPath(10,20,-5,-8) draws over x=5…10 and y=12…20, as the negative-dimension rectangle distance test also expects. boundsOfPath returns x=10, y=20, width=-5, height=-8, and boundsOfPaths treats those as ordered extrema, so the union can exclude part of the rectangle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: signed rectangle extents bypass normalization
- confidence: sure

## A thin contour can have its outside side misclassified
- where: packages/geom/src/paths/contourSides.ts:61 (outsideSide)
- scenario: For a 1000×0.05 rectangle, the longest-edge midpoint is probed 0.1 units on either side. Both probes lie outside, so the routine returns null even for an isolated contour. When this is an oppositely wound island beside a larger contour, growRegion falls back to the larger contour's winding and moves the island's edges inward.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: probe distance proportional to length without regard to thickness
- confidence: sure

## Corner restoration rounds a surviving bevel with matching endpoints
- where: packages/geom/src/paths/cornerRestore.ts:120 (findRun)
- scenario: Supply a radius-10 round trace for the corner at (100,0), and a result outline that goes (0,0) → (90,0) → (100,10) → (100,100) → (0,100) → close. The straight bevel shares the trace's endpoints and bypasses the on-trace midpoint check. Restoring the sharp anchor recreates a round cut with the same endpoints, so final validation accepts it and changes the result by several units despite a 0.001 tolerance.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: straight spans are accepted by endpoints alone
- confidence: sure

## A shallow convex corner can get a concave offset trace
- where: packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)
- scenario: Close the triangle (0,1) → (500,0) → (1000,1) and give its middle anchor a round setback of 200. The probe goes about 2 units down the bisector, past the base at y=1. Growing the triangle then treats its convex tip as concave, moving the trace inward and decreasing its setback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bisector probe can cross a nonincident edge
- confidence: sure

## One unextendable edge prevents restoration of unrelated corners on the same contour
- where: packages/geom/src/paths/cornerRestore.ts:259 (restoreCorners)
- scenario: Use a result `M0 5 C30 5 60 5 90 0 L100 10 L100 100 L10 100 L0 90 Z`, with radius-10 bevel traces at (100,0) and (0,100) from the corresponding sharp outline. Both cuts match their bevels. The first bevel's incoming cubic reaches y=0 only at t=1, at x=90, so it cannot continue to (100,0). The fold fails and rejects both traces, leaving the intact bottom-left bevel expanded even though its two straight edges can reach its anchor.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: one failed extension blacklists every matched run on its contour
- confidence: sure

## Corner restoration cannot fold two intact cuts that share an endpoint
- where: packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)
- scenario: Give both top corners of a 20×100 rectangle a round setback of 10. The expanded path contains both complete cuts meeting at the midpoint of the top edge, with the straight edge fully consumed. The runs share that midpoint anchor, so the overlap guard rules out folding both even when the result is exactly the expanded source.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: adjacent runs cannot share an anchor
- confidence: sure

## A stationary point inside a cubic can get a direction off its tangent
- where: packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)
- scenario: For cubic controls (0,0), (-5,-1), (3,0), (0,3), the derivative at t=0.25 vanishes and the second derivative is (42,12). Both one-sided headings lie on that tangent line. The fallback returns (1,0) from the start-to-second-control vector, so a four-piece contour sample gives a zigzag ridge at that station the wrong normal.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: endpoint fallback reused at interior stationary points
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 10 findings, files read: 13 -->
