## A round or square shaft cap fills part of the hollow triangle
- where: packages/stroke/src/strokeMarkerShapes.ts:132 (BUILTIN_MARKERS)
- scenario: Draw a horizontal width-10 line with `markerEnd: 'triangle-hollow'` and a round or square cap. The shaft centerline ends 42.5 units before the tip, at the center of the back bar. The cap extends 5 units farther, past the inside of the bar at 40 units before the tip, so the shaft shows inside the hollow.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/markerHeads.ts
- size: design
- cause: marker inset ignores shaft cap extension
- confidence: sure

## A ribbon-only metric stretches marker outlines that should stay in path units
- where: packages/stroke/src/strokeToPath.ts:115 (outlineOf)
- scenario: Call `strokeToPath` on a horizontal line with width 10, `markerEnd: 'bar'`, and `metric: { p: 2, q: 0, r: 0.5 }`. The bar's shape is placed in path units, but the recursive outline applies the ribbon metric to its width. The vertical bar comes back 5 units thick across its center rather than 10. The documented metric applies only to the ribbon.
- evidence: read
- severity: medium
- size: line
- cause: ribbon options forwarded to marker outline
- confidence: sure

## Outlining a curved marker can return curve commands
- where: packages/stroke/src/strokeToPath.ts:119 (outlineOf)
- scenario: Outline a line with an inline filled marker drawn as `M0 0 Q-1 2 -2 0 Q-1 -2 0 0 Z`, positioned clear of the shaft by its inset. The raw marker curves reach the curve-preserving `pathUnion`, so the output can contain Q commands despite the public M/L/Z guarantee. The inner/outer cut also passes the raw source path to a curve-preserving boolean.
- evidence: read
- severity: medium
- size: function
- cause: curve-preserving booleans receive unflattened operands
- confidence: sure

## A nonuniform outline frame changes authored corner geometry
- where: packages/stroke/src/strokeToPath.ts:73 (strokeToPath)
- scenario: Pass a polygon with a live circular corner radius and `frame: [4, 0, 0, 1, 0, 0]`. The inverse transform scales the corner radius by the mean scale and leaves its spec live. Stroking resolves a new circular corner in the frame, and the forward transform turns it into an ellipse. The result follows a different centerline from the curved path supplied by the caller.
- evidence: read
- severity: medium
- size: line
- cause: inverse frame transform leaves live corner specs
- confidence: sure

## A dash that revisits a closed path's start can be joined across an initial gap
- where: packages/stroke/src/tessellate/dash.ts:315 (closeOut)
- scenario: Stroke `M0 0 L2 0 L0 0 L0 4 L3 4 L3 0 Z` with `dash: [6, 4]`, `dashOffset: 6`, and butt caps. The first 4 units are off, the first dash starts on the second visit to the origin, and a later dash reaches the seam at length 18. The two dashes acquire a corner join at the origin even though the phase at the actual start was off and both ends should be capped there.
- evidence: read
- severity: medium
- size: function
- cause: seam detection uses position in place of traversal state
- confidence: sure

## A square dash dot loses its orientation when a later dash reaches the seam
- where: packages/stroke/src/tessellate/dash.ts:316 (closeOut)
- scenario: Stroke `M0 0 L10 10 L10 -10 L0 -10 Z` with width 10, square caps, and `dash: [0, 10, 50, 10]`. There is a 45-degree square dot at the start and a dash from arc length 10 through the end at about 54.14. The splice appends the dot as a repeated point, so expansion draws just the vertical tail's axis-aligned cap. Ink at (-6, 0) from the rotated dot disappears.
- evidence: read
- severity: medium
- size: function
- cause: seam splice absorbs a zero-length dash and discards its tangent
- confidence: sure

## A start cap takes the color of a preceding zero-length segment
- where: packages/stroke/src/tessellate/expandPolyline.ts:120 (expandPolyline)
- scenario: Stroke `M0 0 L0 0 L30 0` with a square cap and different per-vertex colors at the first and second anchors. The first quad starts at the second anchor after the zero-length segment is skipped. The cap's new vertices use the first anchor, making the cap fade into a color the attached segment does not use at that end.
- evidence: read
- severity: medium
- size: line
- cause: cap provenance uses point zero instead of the first emitted segment
- confidence: sure

## The ribbon-only metric measures a world marker's inset in the wrong space
- where: packages/stroke/src/strokeToPath.ts:104 (outlineOf)
- scenario: Outline a 100-unit horizontal line with width 10, butt caps, `markerEnd: 'triangle-hollow'`, and `metric: { p: 2, q: 0, r: 0.5 }`. The marker remains in path units, with its rear bar at x=57.5. The plain inset is measured after the metric doubles the centerline length, so the shaft ends at x=78.75 and shows through the hollow.
- evidence: read
- severity: medium
- size: line
- cause: the legacy metric branch passes a world inset as a ribbon-space number
- confidence: sure

## The outline fills notches between overlapping round dash caps
- where: packages/stroke/src/tessellate/dash.ts:280 (fills)
- scenario: Outline a long horizontal stroke with width 100, round caps, and `dash: [20, 8]`. At each gap midpoint, the mesh's cap facets pull both edges in by about 0.35 units. The outline merges the adjacent dashes into a full-width straight strip, adding ink there even with a requested flatten tolerance of 0.1.
- evidence: read
- severity: low
- size: function
- cause: cap overlap is treated as complete coverage of the gap's width
- confidence: sure

## Stroke flattening can accept a chord whose screen-metric cap points in the wrong direction
- where: packages/stroke/src/tessellate/flattening.ts:21 (strokeFlattening)
- scenario: Tessellate `M0 0 Q0.5 5 0 10` with width 10, butt caps, tolerance 1, and metric `{ p: 4, q: 0, r: 0.25 }`. The world-space offset check accepts one vertical chord because the control point is just 0.5 units away. In ribbon space the actual initial tangent is proportional to (2, 1.25), so the cap on the accepted chord misses the endpoint direction by about 58 degrees. The discrepancy is larger than the edge tolerance that the offset check is meant to enforce.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts, packages/stroke/src/markerHeads.ts, packages/geom/src/flatten.ts
- size: design
- cause: flatness measures the stroke offset before the anisotropic metric
- confidence: sure

## An aligned outline clips against a different boundary from the renderer
- where: packages/stroke/src/strokeToPath.ts:107 (outlineOf)
- scenario: Outline `M0 0 Q5 -2 10 0 L10 10 L0 10 Z` with width 0.4, inner alignment, and flatten tolerance 3. Both the stroke and the renderer's clipping fill flatten the top arc to the chord at y=0. The outline intersects the ribbon with the original curve, which reaches y=-1 around x=5. The outline can include (5, -0.2), where the renderer's clipping fill removes the stroke.
- evidence: read
- severity: medium
- size: function
- cause: alignment cut ignores the fill flattening used by the renderer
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

<!-- done: 11 findings, files read: 9 -->
