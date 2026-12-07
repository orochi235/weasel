## Bending can erase a feature of the spine between samples
- where: packages/geom/src/paths/bendAlongPath.ts:100 (appendBent)
- scenario: Stretch a horizontal line across the spine `M0 0 L100 0 L103 4 L106 0 L10000 0` at tolerance 0.5. The spike occupies stations 100–110 of 10004, between consecutive sample stations near 97.7 and 117.2. All sampled points lie on y=0, so the fit omits the peak at y=4 even though the baseline should follow it within 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capped uniform sampling ignores spine feature stations
- confidence: sure

## The bend's stretch and baseline include contours that the bend discards
- where: packages/geom/src/paths/bendAlongPath.ts:52 (bendAlongPath)
- scenario: Bend `M0 0 L10 0 L10 4 L0 4 Z M1000 1000` along a horizontal 100-unit spine. The isolated move is omitted from the output but contributes to the source bounds. The rectangle therefore spans just 1 unit along the spine and sits about 500 units off it. Adding an isolated move should leave the drawn rectangle's bend unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds and warp use different contour sets
- confidence: sure

## Switching the builder's storage origin moves an implicit first anchor
- where: packages/geom/src/paths/builder.ts:74 (setOrigin)
- scenario: Build `new PathBuilder().lineTo(20, 0).setOrigin(10, 0).build()`. The command walk starts the line at local zero, which now bounds and draws at x=10. The line originally started at x=0 and changing coordinate storage should preserve it. Auto-origin has the same effect on a far-away initial endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebasing skips the implicit initial pen
- confidence: sure

## Bounds of a signed-size rectangle return inverted extents
- where: packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)
- scenario: `boundsOfPath(rectPath(10, 20, -4, -5))` returns x=10, y=20, width=-4, height=-5 and disagrees with the bounds of the equivalent polygon from `asPolygonPath`. The drawn rectangle occupies x=6–10 and y=15–20. The same inverted extents can shrink the union in `boundsOfPaths`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rectangle fast path returns signed dimensions without normalization
- confidence: sure

## A thin hole can be classified as filled on both sides and grown in the wrong direction
- where: packages/geom/src/paths/contourSides.ts:61 (outsideSide)
- scenario: Inside a positive 2000×100 rectangle, put the reversed rectangular hole `M10 10 L10 10.05 L1010 10.05 L1010 10 Z`. The probe offset for its longest edge is 0.1, larger than the hole's thickness, so both probes land in the surrounding fill. `growRegion` falls back to the outer contour's sign and expands this hole instead of shrinking it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/growRegion.ts
- size: function
- cause: probe distance ignores nearby boundaries
- confidence: sure

## Corner restoration replaces a straight bevel with a round corner when their cut endpoints coincide
- where: packages/geom/src/paths/cornerRestore.ts:120 (findRun)
- scenario: Take the round radius-10 trace at the elbow of `M0 0 L100 0 L100 100` and restore it onto `M0 0 L90 0 L100 10 L100 100`. The straight chamfer is accepted solely because its endpoints match, then replaced with an arc over 2 units away at its midpoint. The 0.001 tolerance should reject that chamfer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: matching checks no interior points of a line
- confidence: sure

## Restoring a corner can silently delete a corner spec already on the result
- where: packages/geom/src/paths/cornerRestore.ts:160 (foldContour)
- scenario: Restore the bevel radius-10 trace of `M0 0 L100 0 L100 100` onto `M0 0 L90 0 L100 10 L100 100` with an existing round radius-2 spec at (90,0). Matching reads the bare coordinates, then folds away (90,0) and its spec. The result loses its existing rounded transition despite the documented preservation of existing specs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fold candidates can consume already decorated anchors
- confidence: sure

## A successful fold on one contour can hide a failed fold of the same trace on another
- where: packages/geom/src/paths/cornerRestore.ts:218 (failedTraces)
- scenario: Restore a radius-10 bevel at (100,0), cut endpoints (90,0) and (100,10), onto two open contours `M0 0 L90 0 L100 10 L100 100 M94 0 L90 0 L100 10 L100 100`. Both bare runs match. After folding, the second contour turns 90 degrees at the restored anchor with just 6 units of incoming edge, so its cut clamps to 6. The first contour's successful cut clears the shared trace from the set and the invalid second fold survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation tracks a trace globally instead of each folded occurrence
- confidence: sure

## Offset corner traces treat unfilled open outlines as concave
- where: packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)
- scenario: Offset `M0 0 L100 0 L100 100 L0 100` with `openFill: 'none'` and a radius-10 round corner at (100,0) by +2. Offset closes every contour before growing it, so the corner is convex and should give anchor (102,-2), radius 12. The trace's fill test uses the unclosed input's fill setting and generates anchor (98,2), radius 8, so restoration misses the editable corner.
- evidence: read
- severity: medium
- fix: packages/stroke/src/offsetPath.ts
- size: function
- cause: trace classification uses different closure rules from offset geometry
- confidence: sure

## A corner probe can cross the opposite edge of a shallow convex wedge
- where: packages/geom/src/paths/cornerOffset.ts:42 (offsetCornerTraces)
- scenario: Take the triangle `M-100 0 L0 0.2 L100 0 Z` and put a radius-50 round spec on its apex. The probe moves 0.5 down its bisector, landing below the opposite edge at y=0. A positive offset classifies the apex as concave and moves it down instead of up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: probe distance is derived from setback without checking other edges
- confidence: sure

## An implicit start in one contour disables corner rendering throughout the path
- where: packages/geom/src/paths/cornerSegments.ts:59 (decodeContours)
- scenario: Build `lineTo(10,0).moveTo(20,0).lineTo(40,0).lineTo(40,20).close()` and add a round radius-4 corner at flat anchor 2, (40,0). The initial L is supported by the path walker, and the separate triangle's corner has an unambiguous anchor index. The decoder aborts at the initial L, so expansion drops the valid triangle corner and the triangle draws sharp.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts, packages/geom/src/paths/cornerRestore.ts
- size: design
- cause: contour decoding rejects the entire stream at an implicit start
- confidence: sure

## Duplicate points at a run endpoint erase its heading
- where: packages/geom/src/paths/arcRun.ts:107 (locate)
- scenario: Measure the run through (0,0), (20,0), (20,0) and ask for its heading at length 20. Departure lookup skips the nonzero segment and returns (0,0) from the zero-length tail even though the run approaches its endpoint heading (1,0). Arriving lookup has the mirror problem at a zero-length head.
- evidence: read
- severity: low
- fix:
- size: function
- cause: station lookup lets zero-length segments supply directions
- confidence: sure

## Explicitly setting origin to zero leaves automatic origin selection active
- where: packages/geom/src/paths/builder.ts:82 (setOrigin)
- scenario: Call `new PathBuilder().autoOrigin().setOrigin(0, 0).moveTo(20000, 0).lineTo(20010, 0).build()`. It returns an origin of (20005,0) and local x coordinates of -5 and 5, even though the caller explicitly requested storage relative to (0,0). `autoOrigin` says it only picks an origin if one was never set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero origin is also used as the unset state
- confidence: sure

## Adjacent intact corners compete for their shared cut endpoint
- where: packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)
- scenario: Give both top corners of a 20×100 rectangle round radius-10 specs. Expand it and pass it unchanged to `keepCorners([original], expanded)`. The two cuts touch at the midpoint of the top edge, so their valid runs share exactly that anchor. The first run marks it used and the second is excluded, leaving at least one intact corner expanded.
- evidence: read
- severity: low
- fix:
- size: design
- cause: overlap detection treats a shared endpoint as overlapping cut geometry
- confidence: sure

## Zigzag sampling uses the backward tangent at some cubic reversals
- where: packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)
- scenario: Zigzag the open cubic `M0 0 C4 0 -24 0 108 0` with three ridges. At its first interior sample t=1/4, the derivative is exactly zero and travel immediately afterward is along +x. The endpoint fallback uses c2−p0, pointing along −x, so that ridge is displaced to the opposite side from the outgoing direction and from the limit approached just after the reversal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interior stationary points use an endpoint tangent fallback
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

<!-- done: 15 findings, files read: 13 -->
