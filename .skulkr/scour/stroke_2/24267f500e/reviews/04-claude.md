## A closed subpath whose dash ends exactly at the start vertex is stroked as an open run, butt-capped at the seam
- where: packages/stroke/src/tessellate/dash.ts:173 (splitForDash, `dashRemaining <= 1e-9` → flushAndAdvance; closeOut only handles a still-open tail)
- scenario: closed 10×10 square polyline (perimeter 40), `dash: [40, 40]`, dashOffset 0. This is the common "draw-on" pattern `[L, L]` with the offset animated down to 0, where L is the path length (`dashRunLength`). The walk enters seg 3 (p3→p0) with `dashRemaining` 10, consumes it exactly, and `flushAndAdvance(end)` pushes p0→p1→p2→p3→p0 as an *open* polyline. The tail is then null (off phase), so `closeOut` never runs, and neither its seam join nor its "dash is the whole loop → closed polyline" branch applies. `expandPolyline` gets an open run, so the corner at p0 has no join: two butt ends meet there and the miter/round wedge is missing. That is the seam artifact `closeOut`'s doc says it exists to prevent. The same thing happens whenever an on dash ends exactly at the start vertex while the walk started in an on dash (e.g. perimeter 40, `dash: [10, 5, 25, 5]`): the last pushed run and `out[0]` meet at p0 as two separate butt-capped runs. If the dash is any longer than the perimeter, the result is a correct closed loop, so the outcome flips on an exact equality.
- evidence: read (traced by hand through splitForDash for the square case)
- severity: medium
- fix: packages/stroke/src/tessellate/dash.ts
- size: function
- cause: seam merge only considers a run still open at walk end, not one flushed exactly at the seam
- confidence: sure

## `arrow-concave` insets the line to its barbs, leaving the notch empty and a gap between the line and the head
- where: packages/stroke/src/strokeMarkerShapes.ts:96 (BUILTIN_MARKERS, `arrow-concave`, `inset: 3`)
- scenario: the head is `(0,0) (-3,-1.5) (-2,0) (-3,1.5)`, so on the axis its geometry starts at the notch vertex x = -2. `inset: 3` stops the ribbon at x = -3, level with the barb tips. Between x = -3 and x = -2, the region |y| < 1.5·(-2 - x) is neither head nor line. At x = -2.5 that is |y| < 0.75, which takes in the whole line half-width of 0.5. Any `markerEnd: 'arrow-concave'` therefore shows background through the notch: a gap one stroke-width long between where the line stops and the arrowhead. The renderer, the SVG export (via `markerInset`) and `strokeToPath` all draw it. Every other filled head is inset to the point where its geometry first meets the axis (`arrow` 3, `diamond` 4, `circle` 2, `square` 2), and `triangle-hollow`'s comment states the rule ("inset to its back edge"). For this shape that point is the notch, at 2.
- evidence: read (geometry worked out from the coordinates)
- severity: medium
- size: line
- cause: inset measured to the barbs instead of the notch vertex
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 2 findings, files read: 7 -->
