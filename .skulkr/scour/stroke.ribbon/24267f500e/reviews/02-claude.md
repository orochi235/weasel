## A rect's inner/outer stroke with `vertexWidths` or a `nib` is shifted by the uniform width yet reported as aligned
- where: packages/stroke/src/tessellate/stroke.ts:127 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns)
- scenario: `{ kind: 'rect', x: 0, y: 0, width: 100, height: 50 }` stroked `{ width: 4, align: 'inner', vertexWidths: [2, 20, 2, 20] }` (or `nib: { angle: 0, ratio: 0.2 }`). strokePolylines shifts the rect inward by `width / 2` = 2, then populateWidths gives each vertex its own width (10 half-width at the 20 vertices, or a nib factor < 1 on one pair of edges). The centered ribbon on the shifted rect then crosses the rect's edge by 8 where the width is 20, and pulls in from it (a gap) where it is 2 or nib-narrowed. ribbonAligns only checks `alignedStrokeRectHolds(rect, align, width)`, so it returns true and the renderer (`renderer/src/draw/pathPaint.ts:138`) and `strokeToPath` skip the side cut that would have fixed it. Expected: either the shift uses each vertex's own half-widths, or ribbonAligns returns false when `vertexWidths`/`nib` are set so the centered ribbon is cut to its side like any polygon.
- evidence: read (alignedStrokeRect shifts by `width / 2` only; populateWidths runs after the shift with the per-vertex widths)
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: shift and aligned-check ignore per-vertex and nib widths
- confidence: likely

## A nib's direction is read in the metric's space for a rect but in world for any other path
- where: packages/stroke/src/tessellate/stroke.ts:136 (strokePolylines), packages/stroke/src/tessellate/nib.ts:30 (applyNib)
- scenario: under a stretching view (a `metric`, e.g. x scaled 4× against y, as a chart with an unequal zoom), a stroke with `nib` on a rect is flattened in the metric's space (`rectInMetric`), so applyNib measures each edge's direction after `P`; the same rectangle written as a polygon is flattened in world and applyNib measures world directions. `P` changes diagonal directions, so the two give different nib factors on the same edges, and a polygon's nib widths are not mapped through the metric at all (unlike `vertexWidths`, which get `scale`). Same shape, two answers.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/nib.ts, packages/stroke/src/tessellate/vertexWidths.ts
- size: function
- cause: nib applied in whichever space the points happen to be in
- confidence: likely

## Miter limit is sized by the incoming segment's outer edge alone, so a corner between two widths miters or bevels by drawing direction
- where: packages/stroke/src/tessellate/ribbon.ts:178 (emitJoin)
- scenario: a nib or a metric's `scale` splits each corner so the two sides keep their own widths (nib.ts:22 says so). The comment at ribbon.ts:171 assumes "both segments agree on it at the shared corner", which no longer holds. With `halfAtCorner = outerA[1]`, a corner from a thin side (nib factor 0.2) into a thick one has its apex compared against the thin half-width and bevels, while the same corner drawn in the reverse direction (thick into thin) compares against the thick one and miters. Reversing a path's direction changes its joins. Expected: a limit independent of direction, e.g. against the larger (or both) outer half-widths.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: stale assumption that both sides share one width at a corner
- confidence: likely

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 3 findings, files read: 6 -->
