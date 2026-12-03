# Findings: stroke_2

## `arrow-concave` stops the line at the barbs, leaving an empty notch between line and head
- where: packages/stroke/src/strokeMarkerShapes.ts:100 (BUILTIN_MARKERS, `arrow-concave`)
- scenario: any stroke with `markerEnd: 'arrow-concave'` (also what DOT `vee`/`open` and draw.io `classic` read as). The head's notch vertex sits at x = −2 and its barbs at x = −3, but `inset: 3` ends the ribbon at x = −3. Along the centerline the line stops a full unit (one stroke width at the default size) short of the head: from x = −3 to the notch edge (x = −2 at y = 0, −2.33 at y = ±0.5) nothing is painted, so a visible gap of background shows between the line's butt end and the arrowhead. With `inset: 2` the ribbon would reach the notch and lie under the barbs, as every other filled head's line reaches its back. `packages/core/icons/marker.mjs:47-48` draws the icon's line to the notch (`H.line(2)`), and its comment notes the real ribbon "leaves the notch empty". So the icon and the rendered marker disagree.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts, packages/stroke/src/strokeMarkerShapes.test.ts, packages/renderer/src/cache/strokeMeshCache.test.ts (its "same inset" pair relies on 3)
- size: line
- cause: inset measured to the barbs rather than the notch
- confidence: likely

## A zero-length dash due exactly at a closed subpath's end is dropped when the start sat in a gap
- where: packages/stroke/src/tessellate/dash.ts:205-207 (splitForDash, tail handling)
- scenario: a 10×10 rect (perimeter 40) stroked with `dash: [0, 6]`, `dashOffset: 2`, `cap: 'round'`. The walk starts 2 into the pattern, in the gap, so nothing is drawn at s = 0. Dots fall at s = 4, 10, …, 34, and the last gap ends exactly at s = 40. `flushAndAdvance(end)` opens a one-point run for the zero-length dash. The tail branch only makes a dot when `!pl.closed`, and the comment justifies that with "On a closed line that point is the start, whose dash already drew". Here the start drew nothing because it was in a gap, so the dot at the rect's first corner is missing, and `tail.pts.length >= 4` drops the run silently. The same zero-length dash on an open line is drawn, so the two ends disagree. The fix should skip the dot only when the walk started on that same zero-length dash (out[0] is a dot at point 0).
- evidence: read (traced the phase loop and walk by hand for the scenario)
- severity: low
- size: line
- cause: closed-seam case assumes the pattern divides the perimeter
- confidence: likely

## Module doc points to a path that does not exist
- where: packages/stroke/src/strokeMarkerShapes.ts:10 (file header)
- scenario: the header says "Not to be confused with `domains/paths/markers.ts`". No such path exists. The file it means is `packages/geom/src/paths/markers.ts`, so a reader following the pointer finds nothing.
- evidence: read (Glob finds only packages/geom/src/paths/markers.ts)
- severity: low
- size: line
- cause: stale path after a move
- confidence: sure

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 3 findings, files read: 7 -->
