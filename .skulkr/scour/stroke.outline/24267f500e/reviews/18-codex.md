## Ribbon-only metrics stretch world-space marker outlines
- where: packages/stroke/src/strokeToPath.ts:115 (outlineOf)
- scenario: Outline a horizontal line with a built-in bar marker and a ribbon-only metric with twice the stretch along X and half along Y. The bar's centerline stays in world coordinates, but its round outline is built in the ribbon metric, halving its horizontal thickness and doubling its vertical cap reach. The bar no longer ends at its anchor and the outline disagrees with the documented world-space marker.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: line
- cause: ribbon options forwarded to marker outline
- confidence: sure

## Hollow terminators let projecting caps show through
- where: packages/stroke/src/strokeMarkerShapes.ts:132 (BUILTIN_MARKERS)
- scenario: Use a width-8 square-capped horizontal stroke with a default-sized triangle-hollow end marker at x=100. The inset stops the ribbon centerline at x=66, the rear wall's centerline. The rear wall is four units thick and ends at x=68 on the cavity side, but the square cap extends the line to x=70, leaving visible ink inside the hollow that the inset is meant to protect.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/tessellate/expandPolyline.ts
- size: design
- cause: marker insets stop the centerline without allowing for cap projection
- confidence: sure

## Stroke conversion fills visible notches between round dashes
- where: packages/stroke/src/tessellate/dash.ts:276 (fills)
- scenario: Stroke M0 0 H100 with width 40, round caps and dash [10,3]. The mesh has a notch at each gap even where the caps overlap, including at x=11.5 near the y=20 edge. The outline-only pass joins the dashes into one straight ribbon because 3 is below the cap-fill threshold, adding ink across that notch.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/ribbon.ts, packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: round-cap overlap approximated by a solid rectangular gap
- confidence: sure

## Stroke conversion discards the outline's local origin
- where: packages/stroke/src/strokeToPath.ts:87 (outlineOf)
- scenario: Outline a polygon line with origin (100000,0), local endpoints (0,0) and (20000,0), and width 10 with butt caps. The ring is rebased around local x=10000 by the geometry package. Reattaching the input origin replaces that local origin, shifting the returned outline left by 10000 units. Its x range is 90000–110000 and should be 100000–120000.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: line
- cause: nested origins replaced instead of added
- confidence: sure

## A zero-length dash paints a move-only subpath
- where: packages/stroke/src/tessellate/dash.ts:258 (dashRuns)
- scenario: Stroke M10 10 M30 30 L100 30 with a round cap and dash [0,10]. The move-only first subpath has no segment. The end-of-walk dot branch duplicates its only point and the ribbon renders a dot at (10,10), although expandPolyline otherwise skips an open move-only subpath.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/dash.ts
- size: line
- cause: endpoint-dot handling also runs for contours with no segments
- confidence: sure

## A dash that revisits the seam can acquire a spurious closing join
- where: packages/stroke/src/tessellate/dash.ts:318 (closeOut)
- scenario: Stroke M0 0 L10 0 L0 0 L0 10 L10 10 Z with dash [40,20], dashOffset 40, butt caps and miter joins. The first 20 units are a gap, so the only dash starts on the second visit to (0,0) and ends at the real seam. Matching coordinates make closeOut mark the dash as closed, putting a miter at (0,0) where the two independently butt-capped endpoints should be.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/dash.ts
- size: function
- cause: coordinate equality stands in for the dash's arc-length position
- confidence: sure

## A ribbon-only metric measures marker trims in the wrong space
- where: packages/stroke/src/strokeToPath.ts:103 (outlineOf)
- scenario: Use a horizontal line ending at x=100, width 2, an arrow marker, and the ribbon-only metric {p:2,q:0,r:0.5}. The world-space arrow extends back to x=94. The ribbon interprets its inset of 6 in metric units and stops at x=97, so it sticks across the narrowing arrow sides. The line should stop at x=94, as it does with the same metric supplied as spaces.ribbon and the head left in world.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: line
- cause: legacy ribbon metric implicitly governs world-space insets
- confidence: sure

## Filled curved markers violate the documented M/L/Z output contract
- where: packages/stroke/src/strokeToPath.ts:112 (outlineOf)
- scenario: Convert a straight stroke with an end marker drawing such as d: 'M -2 8 Q -4 12 -6 8 Z', leaving the drawing's fill at its default. The filled marker remains a quadratic in the disjoint union because its curves are passed directly to the curve-preserving boolean operation. A consumer that expects only the documented M/L/Z commands receives a Q.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: curve-preserving union receives an unflattened marker fill
- confidence: sure

## Files read

packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeSpaces.ts
packages/stroke/src/strokeToPath.bench.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 8 findings, files read: 9 -->
