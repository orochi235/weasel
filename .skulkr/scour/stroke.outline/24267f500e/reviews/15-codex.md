## The ribbon metric stretches an outlined marker that was placed in world space
- where: packages/stroke/src/strokeToPath.ts:115 (outlineOf)
- scenario: Outline a horizontal path with an arrow-open end and the ribbon metric { p: 2, q: 0, r: 0.5 }, using the documented metric option. The marker vertices are placed in world space, but the recursive stroke gives their round outline a width measured in the ribbon metric. A round tip becomes twice as tall and half as wide as specified in world units.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ribbon options forwarded to the marker outline
- confidence: sure

## Round line caps put ink inside the hollow triangle
- where: packages/stroke/src/strokeMarkerShapes.ts:132 (BUILTIN_MARKERS)
- scenario: End a horizontal width-10 stroke with a round cap and triangle-hollow at its default size. In marker units the centerline stops at x=-4.25 and the cap reaches x=-3.75. The hollow starts just inside x=-4 at its center, so the cap is visible through the triangle.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/markerHeads.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: hollow head inset ignores ribbon cap reach
- confidence: sure

## Marker entries accumulate under every key used with a shared drawing
- where: packages/stroke/src/strokeMarkers.ts:89 (markerFromDrawing)
- scenario: An editor reuses one arrow drawing for imported connectors and gives each connector's marker a distinct document-scoped key. After deleting connectors or closing documents, retaining that shared drawing also retains every key, entry and any lazily parsed coordinates. Repeated imports grow the cache for the lifetime of the shared drawing.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded per-drawing key map
- confidence: sure

## A dash that starts at a later visit to the start coordinate is joined across the seam
- where: packages/stroke/src/tessellate/dash.ts:315 (closeOut)
- scenario: Dash M0 0 L10 0 L0 0 L0 10 L-10 10 L-10 0 Z with [40,20] and dashOffset 40. The first 20 units are off. The sole dash begins at the second visit to (0,0) and ends 40 units later at the seam. Equal endpoint coordinates cause closeOut to mark it closed and replace its two caps with a corner join, even though an off run separates those endpoints on the source path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coordinate equality substitutes for source seam membership
- confidence: sure

## Square dots due at an interior dash boundary can inherit the next segment's direction
- where: packages/stroke/src/tessellate/dash.ts:238 (dashRuns)
- scenario: Dash M0 0 L10 0 L20 10 with [0,10] and square caps. The dot due at length 10 is queued when the horizontal segment ends, then flushed with the diagonal segment's tangent. Ending the path at the same boundary instead uses the horizontal tangent for that dot, so appending a segment rotates ink already present at the endpoint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending dot has no stored boundary tangent
- confidence: likely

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
