## Bounds of a rectangle with negative dimensions miss its drawn extent
- where: packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)
- scenario: `rectPath(10, 20, -5, -8)` draws from (5, 12) to (10, 20). Its bounds retain the reversed edges, and a singleton `boundsOfPaths` union likewise returns negative dimensions instead of the envelope at (5, 12) with size (5, 8).
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: unnormalized rectangle fast path
- confidence: sure

## A trailing duplicate vertex erases the run's final heading
- where: packages/geom/src/paths/arcRun.ts:110 (arcRun)
- scenario: A straight run through (0, 0), (10, 0), (10, 0) has length 10. The default `headingAt(10)` selects the final zero-length segment and returns (0, 0), losing the (1, 0) direction of travel at the end.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: station lookup selects zero-length segments
- confidence: sure

## A retained spine corner can put the bend outside the requested tolerance
- where: packages/geom/src/paths/bendAlongPath.ts:81 (stationOff), packages/geom/src/paths/bendAlongPath.ts:102 (appendBent)
- scenario: Bend a horizontal line 10 units above the baseline of a shape along the spine (0, 0) → (50, 0) → (50, 50). At the corner a point on the line jumps from the limit (50, -10) to (60, 0), because the heading switches abruptly. The fitter connects the two sides with a continuous curve, putting the output several units from the exact warped outline even at a tolerance of 0.5.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: discontinuous normal field fit as continuous geometry
- confidence: sure

## An origin moves the implicit start of a builder's first segment
- where: packages/geom/src/paths/builder.ts:125 (reopen), packages/geom/src/paths/builder.ts:158 (build)
- scenario: Build with `setOrigin(100, 100).lineTo(110, 100).close().lineTo(120, 100)`. The first line has no M, so walkers start it at stored (0, 0), which is (100, 100) in path space. After close, the builder inserts an M at path-space (0, 0). The new subpath starts at a different point than the close returned to, and setting the origin has moved the first line's implicit start as well.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: implicit first point omitted from coordinate rebasing
- confidence: sure

## A partial build pins automatic origin selection for later geometry
- where: packages/geom/src/paths/builder.ts:159 (build)
- scenario: Call `build()` after `autoOrigin().moveTo(32768.00075, 0)`, then append `lineTo(0.00075, 0)` and build again. The snapshot has assigned the builder an origin of 32768, so the new endpoint's offset rounds to -32768 in Float32 and reads back as 0. Building the same complete path in one go picks 16384 and the endpoint reads back as 0.0009765625.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: automatic origin committed to mutable builder state
- confidence: sure

## A thin contour can grow inward when a probe crosses both sides
- where: packages/geom/src/paths/contourSides.ts:61 (outsideSide)
- scenario: Grow a compound path with a large clockwise square and a separate counterclockwise rectangle 1000 units long and 0.05 units wide. Both probes at the midpoint of the rectangle's longest edge are outside because the probe distance is 0.1. The rectangle then uses the compound path's clockwise fallback and offsets inward.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: probe distance tied to segment length instead of local clearance
- confidence: sure

## A covered edge can hide the outside of a partially overlapping contour
- where: packages/geom/src/paths/contourSides.ts:55 (outsideSide)
- scenario: Put a counterclockwise 100×10 rectangle at (0, 0) and a positively wound 200×200 square at (25, -100). The longest-edge midpoint of the rectangle is inside the other contour, where the opposite windings cancel on the rectangle's interior side. The probe votes for growing toward its interior, so the exposed part left of x=25 shrinks when `growRegion` is called.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/growRegion.ts
- size: design
- cause: one contour-wide side inferred from one sample despite changing winding across intersections
- confidence: sure

## Bevel offset traces use the setback formula for a round corner
- where: packages/geom/src/paths/cornerOffset.ts:45 (offsetCornerTraces)
- scenario: Grow a square with a setback-10 bevel at (0, 0) by 2 with miter joins. The bevel starts on x+y=10, so its grown parallel lies on x+y=10−2√2. The trace grows the setback to 12 at (-2, -2), putting the trace on x+y=8 instead. The exact bevel in the offset outline cannot be restored with the generated trace at the default tolerance.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: shape-independent setback adjustment
- confidence: sure

## Offset traces classify an open unfilled contour differently from the offset operation
- where: packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)
- scenario: Offset the open path (0, 0) → (100, 0) → (100, 100) → (0, 100), with `openFill: 'none'` and a setback-10 round corner at (100, 0), by +2. `offsetPath` closes the contour and grows this corner toward (102, -2), but the trace probes the original unfilled path and instead predicts (98, 2) with a reduced setback.
- evidence: read
- severity: medium
- fix: packages/stroke/src/offsetPath.ts
- size: function
- cause: winding probe uses different closure semantics from offset
- confidence: sure

## Restoration replaces a straight bevel with a round cut that was absent from the result
- where: packages/geom/src/paths/cornerRestore.ts:120 (findRun)
- scenario: Supply the round setback-10 trace for the corner (0, 20) → (0, 0) → (20, 0), and a result (0, 20) → (0, 10) → (10, 0) → (20, 0). The straight bevel passes the run check based on its endpoints and the rebuilt round passes the endpoint check. The result's bevel has been replaced by an arc over two units away at its midpoint, despite tolerance 0.001.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: straight run segments skip geometric trace validation
- confidence: sure

## Restoration cannot fold adjacent corners whose cuts touch
- where: packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)
- scenario: Expand a 20×100 rectangle with setback-10 round corners at both ends of its 20-unit top edge, then restore with the original traces. The arcs meet at (10, 0) with no intervening edge. The two matching runs share that anchor, so the first run reserves it and the other intact corner cannot fold back.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: adjacent runs treated as overlapping at a common endpoint
- confidence: sure

## A cusp sample can use a direction perpendicular to the curve
- where: packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)
- scenario: Sample the cubic with control points (3, -1), (-5, 3), (3, -9), (27, 27) at t=0.25. The derivative vanishes at the cusp and the limiting travel directions lie along the x-axis. The fallback returns (0, -1) from the start and second control points, turning a contour effect's normal sideways at the cusp.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: endpoint tangent fallback reused at interior stationary points
- confidence: sure

## A lone move can consume most of the spine in stretch mode
- where: packages/geom/src/paths/bendAlongPath.ts:52 (bendAlongPath)
- scenario: Bend `M0,0 L100,0 M1000,0` along a straight 100-unit spine. The cubic contour conversion drops the final moveto-only contour, but the stretch computation still takes its x from `boundsOfPath`. The only output segment spans 10 units, so the shape's outline uses one tenth of the spine.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: stretch bounds measured over points the warp drops
- confidence: sure

## One unextendable edge blocks restoration of unrelated corners on the same contour
- where: packages/geom/src/paths/cornerRestore.ts:258 (restoreCorners)
- scenario: Expand a 100×50 rectangle with setback-10 round corners at (0, 0) and (100, 0). Replace the line (0, 50) → (0, 10) with a quadratic using control (10, 25). Both cut arcs can still be matched, but the quadratic has x=0 only at its two endpoints, so it cannot extend to (0, 0). The retry rejects both traces, including the intact corner with unchanged adjacent edges.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: edge extension failure rejects all runs in the contour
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

<!-- done: 14 findings, files read: 13 -->
