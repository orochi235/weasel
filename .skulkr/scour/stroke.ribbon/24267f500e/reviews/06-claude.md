# Findings: stroke_3

## Miter limit is sized by the incoming segment's width only, so a nib's corners miter or bevel depending on travel direction
- where: packages/stroke/src/tessellate/ribbon.ts:163 (emitJoin, `halfAtCorner = outerA[1]`, checked at line 182)
- scenario: a stroke with a `nib` (angle 0, ratio 0.2, width 2) on a rect or an L path with the default `miter` join. `applyNib` gives each side of a corner its own width (horizontal legs half 0.2, vertical legs half 1). At a corner entered along a horizontal leg, the apex sits hypot(1, 0.2) ≈ 1.02 from the joint, compared with `miterLimit · 0.2` = 0.8 (limit 4), so the corner bevels. At a corner entered along a vertical leg, the same apex is compared with 4 · 1 = 4, so it miters. A closed rect draws two mitered and two beveled right angles, though every corner has the same angle and widths. The comment above says "Both segments agree on it at the shared corner", which a nib's corner split breaks. The limit should come from the corner (for example the larger of the two outer half widths, or the SVG angle test), not from which segment comes first.
- evidence: read (traced applyNib's per-side widths through emitJoin's limit test)
- severity: medium
- fix: packages/stroke/src/tessellate/ribbon.ts
- size: line
- cause: limit reads one side of an asymmetric corner
- confidence: likely

## Inner/outer-aligned rect with a nib or vertexWidths is shifted by the uniform width, and ribbonAligns still reports it aligned
- where: packages/stroke/src/tessellate/stroke.ts:127 (strokePolylines, rect shift) and :166 (ribbonAligns)
- scenario: a `RectPath` stroked with `align: 'inner'`, width 4, and `nib: { angle: 0, ratio: 0.25 }` (or with `vertexWidths` that differ from `width`). `alignedStrokeRect` moves the rect inward by width/2 = 2. Then `populateWidths` → `applyNib` narrows the horizontal edges to 1, so their ribbon covers 1.5–2.5 inside the edge, leaving a 1.5-unit gap between the stroke and the rect's edge. With vertexWidths, the band is likewise off-center from the edge. `ribbonAligns` only checks `alignedStrokeRectHolds(rect, align, width)` and returns true, so `pathPaint`/`strokeToPath` never cut a centered ribbon to its side. The stroke ends up floating off the edge instead of sitting flush against it. Either the shift should use the per-edge widths, or `ribbonAligns` and `strokePolylines` should decline the fast path when `nib` or `vertexWidths` is set.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: fast path assumes uniform width
- confidence: likely

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 2 findings, files read: 6 -->
