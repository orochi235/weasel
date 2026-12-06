## `arrow-concave` insets the line to its back tips, leaving a gap a stroke-width long between the line and the head
- where: packages/stroke/src/strokeMarkerShapes.ts:98 (BUILTIN_MARKERS, `arrow-concave`)
- scenario: any stroke with `markerEnd: 'arrow-concave'` (also what draw-XML `classic` and DOT `vee`/`open` arrows read as). The head is `[0,0, -3,-1.5, -2,0, -3,1.5]`: its back tips are at x=-3, off the axis at y=±1.5, and the notch reaches in to x=-2 on the axis. `inset: 3` stops the ribbon at x=-3. The line is 1 unit wide (size defaults to the width), so it covers |y|≤0.5, and in that band the head's notch edge sits at x≈-2.0 to -2.33. Nothing is drawn between x=-3 and that edge, so a hole one stroke-width long shows between the line's end and the arrowhead, on the axis where the eye looks. It should read as one shape. With `inset: 2` the butt end's corners (-2, ±0.5) lie inside the head, since the notch edge at y=0.5 is x=-2.33, so no gap shows and no line shows through.
- evidence: read (geometry worked by hand from the path and inset; `strokeMarkerShapes.test.ts:41` and `renderer/src/cache/strokeMeshCache.test.ts:158` pin inset 3, but they only restate the value and give no reason)
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts, packages/stroke/src/strokeMarkerShapes.test.ts, packages/renderer/src/cache/strokeMeshCache.test.ts
- size: line
- cause: inset copied from `arrow` (back edge at -3) and not moved to the concave notch at -2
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
