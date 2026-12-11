# stroke_2 findings

## A round or square line cap pokes into the hollow of `triangle-hollow` and `diamond-hollow`
- where: packages/stroke/src/strokeMarkerShapes.ts:131 (BUILTIN_MARKERS, `triangle-hollow` inset 4.25; `diamond-hollow` at :145)
- scenario: `{ width: 1, cap: 'round', markerEnd: 'triangle-hollow' }` on a straight line. The inset stops the ribbon at x = −4.25 units, the centerline of the head's back edge (back edge at −4, moved back 0.25 by `outlined(0.5, …)`, so its ink spans −4.5..−4.0). `tessellateStroke` applies `stroke.cap` at the trimmed end like any other end (`expandPolyline` emits the cap from `style.cap`, nothing switches it to butt at an inset), so the round cap reaches 0.5 units forward to −3.75. That is 0.25 units past the outline's inner edge, inside the hollow. `square` does the same with a full-width bar. `diamond-hollow` is worse: its back is a vertex at −4.25, and a cap of radius 0.5 reaches well into the diamond, which is only 0.3 units tall half a unit in. The file header says a hollow head's inset stops the line "at the back edge, so the line does not show through". That holds only for `cap: 'butt'`. The crow's-foot zero heads are fine, because their outline is as wide as the line, so the cap ends exactly at the outline's inner edge.
- evidence: read (strokeMarkerShapes geometry, markerInset.ts `markerInset`, expandPolyline caps at :122–134, tessellate/stroke.ts:104 `cap: stroke.cap ?? 'butt'`)
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts, packages/stroke/src/markerInset.ts (or tessellate/stroke.ts: butt the end a head insets)
- size: function
- cause: inset measured without the cap's forward reach
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 1 findings, files read: 7 -->
