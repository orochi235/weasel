## A round join loses its arc where one side of the corner has zero width
- where: packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)
- scenario: Stroke (0,0) → (20,0) → (20,20) with a round join and a horizontal nib with ratio 0. The incoming segment has zero width and the outgoing segment has full width. The incoming outer point is the joint itself, so atan2(0,0) gives the same angle as the outgoing outer edge and no arc vertices are emitted. The round transition should sweep the quarter turn between the two segment normals, growing from zero radius.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/ribbon.ts
- size: function
- cause: deriving direction from a zero-radius point
- confidence: sure

## Caps and non-miter joins reverse the ribbon mesh's triangle winding
- where: packages/stroke/src/tessellate/ribbon.ts:68 (emitCap), :102 (emitCap), :324 (emitRoundJoin), :342 (emitBevel)
- scenario: Tessellate a horizontal line with square or round caps, or an east-then-north polyline with a bevel or round join. The segment quads have positive signed triangle area, while the caps and join triangles have negative area. A caller drawing the returned mesh with single-sided rendering loses those pieces, and the mesh disagrees with the consistently oriented outline.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/ribbon.ts
- size: function
- cause: reversed triangle indices
- confidence: sure

## The shifted-rect shortcut changes aligned bevel and round corners
- where: packages/stroke/src/tessellate/stroke.ts:204 (alignedRect)
- scenario: Draw a 100×50 rect at (0,0) with width 10, inner alignment and a bevel join. The shortcut moves the centerline to (5,5) and cuts off the original corner along the line from (0,5) to (5,0), leaving (1,1) unpainted. The same four edges authored as a closed polygon are stroked at double width and clipped to the fill, covering (1,1) with the two straight strips. The outer shortcut also changes the join: with bevel alignment it connects (-10,-5) to (-5,-10) instead of connecting (-10,0) to (0,-10) on the equivalent polygon.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: offsetting the join's center before constructing its shape
- confidence: sure

## A dash boundary can turn a forced bevel back into a miter
- where: packages/stroke/src/tessellate/stroke.ts:115 (ribbonRuns)
- scenario: Stroke (0,0) → (100,0) → (100,100) with vertex widths [2,6,6], a miter join and dash [20,75]. The painted interval from 95 to 115 crosses the corner. Its incoming fragment tapers only from 5.8 to 6, so expansion emits a miter, although the authored segment tapers from 2 to 6 and the documented 1.5 threshold forces that join to bevel. Moving a trim endpoint close to the corner can change the join the same way.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts, packages/stroke/src/tessellate/dash.ts, packages/stroke/src/trim/windowPolylines.ts
- size: design
- cause: deciding the taper after the source segments have been shortened
- confidence: sure

## Files read

packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonRings.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 4 findings, files read: 7 -->
