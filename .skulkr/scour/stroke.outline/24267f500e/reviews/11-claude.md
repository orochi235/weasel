# Findings: stroke_2

## A round- or square-capped line shows through hollow heads and pokes past the leading edge of open heads
- where: packages/stroke/src/strokeMarkerShapes.ts:121 (BUILTIN_MARKERS: `triangle-hollow`, `diamond-hollow`, `arrow-open`, `bar`, `crow-*`)
- scenario: Every inset is authored for a butt end. `markerInset` (markerInset.ts:36) returns `inset × size` whatever `stroke.cap` is, and the trimmed run still takes the stroke's cap (expandPolyline.ts emitCap), which reaches half a width past the cut. Take a stroke of width 1 with `cap: 'round'` and `markerEnd: 'triangle-hollow'`. The ribbon stops at x = −4.25, the middle of the head's back outline (which spans −4.5 to −4.0), and its round cap reaches −3.75, so a half-disc of line sits 0.25 inside the hollow. The triangle-hollow comment says the inset is there "so the line does not show through the hollow". `diamond-hollow` does the same at its back vertex. Heads with inset 0 (`bar`, `crow-one`, `crow-many`, `crow-one-many`) end the line at the anchor, so a round or square cap puts ink up to x = +0.5. The module doc says "no ink sits at positive X". With `arrow-open` and a square cap, the cap's corners at (0, ±0.5) stick out beside the tip, outside the arms' round joins. Round caps are an everyday choice for diagram connectors, so ordinary use reaches this, and `strokeToPath` builds the same ink into the outline.
- evidence: read (traced the inset, the trim and the cap geometry by hand; no test in packages/stroke covers a marker on a round- or square-capped stroke)
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/strokeMarkerShapes.ts
- size: function
- cause: inset ignores the cap's extension
- confidence: likely

## `expandPolyline` throws when given arc lengths but no `out.lengths`
- where: packages/stroke/src/tessellate/expandPolyline.ts:133 (expandPolyline → ownVertices)
- scenario: Call `expandPolyline(pl, style, out, at)` with `at` set but an `out` that has no `lengths` array. `projectQuads` (line 129) and `emitDot` (line 206) both check `at && out.lengths`. Each join and each cap calls `ownVertices` on `at` alone (lines 133, 143, 150), and `ownVertices` does `const lengths = out.lengths!` and then `lengths[v] = s`. The first join or cap throws a TypeError. The fix is to skip arc lengths when `out.lengths` is missing, as the other two calls already do. Today's only caller (clipRibbon.ts:169) always sets `lengths`, so no current path reaches this.
- evidence: read
- severity: low
- size: line
- cause: inconsistent guard (`at` vs `at && out.lengths`)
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
