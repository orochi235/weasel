## Outlined built-in heads overshoot the anchor by half an outline width, unlike the filled heads
- where: packages/stroke/src/strokeMarkerShapes.ts:85 (BUILTIN_MARKERS: `arrow-open`, `bar`, `crow-one`, `crow-many`, `crow-one-many`, `crow-zero-many`)
- scenario: the module doc (line 4) says "no geometry sits at positive X", and the `crow-one` comment says the head's "leading edge on the anchor as every marker's is". But every `outline` head is stroked with `cap: 'round', join: 'round'` (renderer `markerCommands.ts:46`, `strokeToPath.ts:81`, svg `markerDefs.ts:96`), and these heads put a stroked vertex or endpoint exactly at x = 0: the `arrow-open` apex (0,0), the `bar` line at x = 0, the crow-one run's end (0,0), and the crow-foot prong tips (0, ±2.5). With outline width 1, the ink reaches x = +0.5 units, which is half a line width past the path's end. Example: on a 4 px connector ending on a node's edge, `arrow-open` and `crow-many` cut 2 px into the node, while `arrow`, `diamond` and `circle` stop exactly at the edge. The anchor should sit on the ink's leading edge, as it does for the filled heads.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeMarkerShapes.ts
- size: function
- cause: geometry authored to the anchor ignores the outline's half-width
- confidence: likely

## Circular marker geometry is always a 32-gon, whatever the size or flatten tolerance
- where: packages/stroke/src/strokeMarkerShapes.ts:46 (circlePoints)
- scenario: `dot`, `circle` and the crow's-foot zero circle are built with a fixed 32 segments in marker units, then scaled by `size` (by default the stroke width). The sagitta is r·(1 − cos(π/32)) ≈ 0.0048·r. A 100-unit stroke with `markerMid: 'dot'` has r = 120, so its facets sit about 0.58 units off the true circle. That is past the default flatten tolerance, and `strokeToPath`'s `flattenTolerance` cannot tighten it, because `MarkerCtx` carries no tolerance. The 2-unit-radius crow zero reaches the same error at about a 60-unit width. The segment count should follow the resolved radius and the tolerance.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeMarkerShapes.ts, packages/stroke/src/strokeMarkers.ts (MarkerCtx), packages/stroke/src/markerHeads.ts
- size: function
- cause: fixed segment count, not derived from scaled radius
- confidence: sure

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 2 findings, files read: 7 -->
