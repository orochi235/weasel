## Round joins lose their sweep when an outer edge reaches the centerline
- where: packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)
- scenario: Stroke (0,0) → (20,0) → (20,-20) with a round join and a horizontal nib of ratio 0. The incoming outer edge ends at the corner itself, so atan2(0,0) gives 0, the same angle as the outgoing outer edge. The join emits no curved wedge even though the segment normals turn 90 degrees and the arc should grow from zero to the outgoing radius.
- evidence: read
- severity: medium
- size: function
- cause: sweep derived from radius-scaled vectors
- confidence: sure

## Caps and bevel and round joins have reversed triangle winding
- where: packages/stroke/src/tessellate/ribbon.ts:69 (emitCap), packages/stroke/src/tessellate/ribbon.ts:324 (emitRoundJoin), packages/stroke/src/tessellate/ribbon.ts:342 (emitBevel)
- scenario: Render the public tessellateStroke mesh for an eastbound line with a square cap using a front-face-only material. The straight quad has positive signed triangle area, while the cap has negative area, so the cap disappears. Round caps and the bevel and round wedges on an ordinary right-angle bend also use the opposite winding from the quad. The ribbonRings module explicitly describes these pieces as sharing a winding.
- evidence: read
- severity: low
- size: function
- cause: reversed index order in cap and join emitters
- confidence: sure

## Inner-aligned bevel rectangles leave holes at their authored corners
- where: packages/stroke/src/tessellate/stroke.ts:204 (alignedRect)
- scenario: Outline a 100×50 RectPath at (0,0) with width 10, inner alignment and a bevel join using strokeToPath. The shifted centerline starts at (5,5); its outer bevel runs between (0,5) and (5,0), leaving (1,1) uncovered. The equivalent four-edge closed polygon takes the doubled-ribbon-and-clip path and covers (1,1), which is within both inside edge strips. A round join on the fast path similarly leaves part of the corner uncovered.
- evidence: read
- severity: medium
- size: function
- cause: shifted rectangle applies join to a different corner
- confidence: sure

## Files read

packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonRings.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 3 findings, files read: 7 -->
