## A zero-width nib edge can collapse a round join
- where: packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)
- scenario: Stroke (0,0) → (10,0) → (10,10) with a round join and a level nib of ratio 0. The first segment has zero width and the second has full width. The incoming outer vertex coincides with the joint, so its angle is read as zero, the same as the outgoing outer vertex. The fan collapses instead of sweeping through the quarter turn with increasing radius.
- evidence: read
- severity: low
- size: function
- cause: infers the angle from a zero-length radius
- confidence: sure

## Miter tips kink away from mildly tapered edges
- where: packages/stroke/src/tessellate/ribbon.ts:233 (emitJoin)
- scenario: Stroke (-10,0) → (0,0) → (0,10) with a miter join and vertex widths [8,10,10]. The taper is below the default bevel threshold. The outer edge enters from (-10,-4) to (0,-5) and should extend to (5,-5.5) on the outgoing outer edge. The miter uses the centerline direction and places the tip at (5,-5), making a kink where it should extend the trapezoid edge.
- evidence: read
- severity: medium
- size: function
- cause: intersects centerline directions instead of the tapered edges
- confidence: sure

## A round join with sharply different nib widths folds its fan outside the outline
- where: packages/stroke/src/tessellate/ribbon.ts:291 (emitRoundJoin)
- scenario: Stroke (0,-30) → (0,0) → (-30,0) with width 20, round joins and nib { angle: 0, ratio: 0.05 }. Each segment has constant width, so taper does not bevel the corner. The inner intersection is (-0.5,-10). The outer arc ends at (0,0.5) after passing through about (0.27,1.53). From the inner intersection, the last arc edge turns back across earlier fan rays. The fan triangles cover a sliver outside the arc boundary, so the triangle mesh and nonzero outline disagree there.
- evidence: read
- severity: medium
- size: function
- cause: fans a variable-radius arc from an inner pivot outside its visibility region
- confidence: likely

## Files read

packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonRings.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts
<!-- done: 3 findings, files read: 7 -->
