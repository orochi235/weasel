## Legacy ribbon metrics stretch world-space marker outlines
- where: packages/stroke/src/strokeToPath.ts:115 (outlineOf)
- scenario: Outline a horizontal stroke with a bar end marker using the documented metric-only option and a metric that doubles horizontal distances. The bar is placed in world space, but its round outline inherits the ribbon metric and comes back horizontally compressed, leaving a gap between the ribbon's butt end and the bar. The metric-only option promises world-space heads.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ribbon options forwarded to world-space head outline
- confidence: sure

## Dotted strokes paint standalone move commands
- where: packages/stroke/src/tessellate/dash.ts:258 (dashRuns)
- scenario: Draw M10 10 M30 30 L50 30 with dash [0,5] and round caps. The extractor emits an open, one-point polyline for the first moveto. The dash walk traverses no segments, then its end-dot branch duplicates the move point into a drawable dot. The standalone moveto should contribute no ink.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: end-dot synthesis runs on open subpaths without a segment
- confidence: sure

## A closed seam overwrites the direction of a square-capped starting dot
- where: packages/stroke/src/tessellate/dash.ts:316 (closeOut)
- scenario: Draw M0 0 L20 0 L10 10 Z with dash [0,5,100,5] and square caps. The first dash is a dot oriented along the first horizontal segment. The last dash reaches it along the diagonal closing segment. Merging the dot into the last dash drops the dot's tangent and replaces its axis-aligned square with an end cap along the diagonal, losing ink from the original dot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: seam joining treats a directional dot as a continuation
- confidence: sure

## A leading repeated vertex gives the cap and ribbon different anchor colors
- where: packages/stroke/src/tessellate/expandPolyline.ts:120 (expandPolyline)
- scenario: Tessellate M0 0 L0 0 L20 0 with a square cap and distinct per-anchor colors at the first two anchors. The first nonzero segment's base vertices carry anchor 1, but the added cap corners carry anchor 0. The shared start edge and far cap edge get different colors even though the cap is attached to one end of one segment and should take that end's color throughout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: start cap reads point zero instead of its segment's source
- confidence: sure

## Short round-cap gaps add ink to the converted outline
- where: packages/stroke/src/tessellate/dash.ts:170 (dashRuns)
- scenario: Stroke a straight line with width 20, round caps, and dash [8,1.5]. The outline path merges neighboring dashes into a straight-sided ribbon because 1.5 is below the merge threshold. Direct tessellation draws the two round caps, which leave a notch on each side. The converted path fills both notches despite promising the same ink region as the drawn stroke.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: round-cap overlap approximation is used only for outline generation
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

<!-- done: 5 findings, files read: 9 -->
