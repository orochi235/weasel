## A solid stroke's point-pick misses its square cap and hits beyond its butt cap
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Pick the unfilled path `M0 0 L100 0` with a solid width-20 stroke and zero pick tolerance. With a square cap, (108,8) is painted but misses because it is more than 10 units from the endpoint. With a butt cap, (105,0) picks despite lying beyond the end of the ribbon. Area picking reads the actual stroke region.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: distance to centerline substituted for the painted solid ribbon
- confidence: sure

## Marker-only strokes pick empty space around an arrowhead
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:121 (headsCover)
- scenario: Give a rightward open line an end marker with its own fill and no shaft paint. A tip-seated triangular arrow whose drawing lies entirely behind its tip still picks points just ahead of the tip, even with zero pick tolerance. The radius test accepts the same distance in every direction. An area pick reads the actual head region.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: head outline replaced by a circular reach test
- confidence: sure

## Marker-only point picking remeasures a trim after the pose stretches the path
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:54 (inkCovers)
- scenario: Give the open path `M0 0 L100 0 L100 100` a rect pose with transform `[2, 0, 0, 1]`, an end trim of 0.5, and a small end marker with its own fill and no shaft paint or inset. The painter measures 100 of 200 local units and puts the marker at the elbow. The point pick passes the transformed path and the original trim to `markerPlacements`, which measures 150 of 300 world units and tests for the marker 50 units before the elbow. The visible marker misses and the displaced position picks.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: local trim span discarded before placing heads
- confidence: sure

## A screen-space cap built from vertex widths can extend past the drawn bounds
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:183 (capReach)
- scenario: Draw a 100-by-100 rect at the origin with screen map `[0.25, 0, 0, 1]`, a painted `{ px: 2 }` stroke, `vertexWidths: [20, 20, 20, 20]`, bevel joins, round caps, and authored trim `{ end: 0.125 }`. The visible top-edge run starts with a cap of radius 10 screen pixels, which reaches about 40 local units left. The measured closed ribbon has no cap and reaches only 10 units left. The cap allowance adds 10 local units and 1 screen pixel (4 local units), leaving the selection box well inside the painted cap.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: world vertex widths treated as isotropic after a screen-space cap is built
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 4 findings, files read: 6 -->
