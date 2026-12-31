## Transformed derived parts pick solid and dashed strokes at different widths
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:191 (partsCover)
- scenario: Return a horizontal line from pathFromParts with a solid world-unit stroke of width 10, then give the derived node a pose transform of [1, 0, 0, 3]. At the middle of the line, a point 10 world units from its center is inside the painted ribbon. Picking transforms the outline but still uses a 5-unit reach and misses. A dashed stroke on the same part builds its region in local space and transforms the ribbon, so the middle of a painted dash picks at the rendered width when the point reaches the refinement.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/scenePointQuery.ts, packages/core/src/canvas/pickIndex/nodeBroadBox.ts
- size: design
- cause: local stroke reach applied to world outline
- confidence: sure

## Derived dashed parts keep stale marker geometry after a registry change
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:49 (dashedPartRegion)
- scenario: Pick a dashed derived part with a registered named end marker, then replace that marker with a larger shape while leaving the part path, stroke, pose and view unchanged. The renderer draws the replacement, but picking newly visible ink still uses the old region. The region includes marker geometry and the cache key never checks the marker registry generation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing marker generation in dash cache key
- confidence: sure

## Group drawn bounds undercount a pixel-width border at ordinary zooms
- where: packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:64 (groupBoxDrawnBounds)
- scenario: Give a rectangular group a centered 10-pixel border at uniform zoom 1.01. The renderer snaps the width scale to 1, so the border extends 5 world units on each side. The rect fast path measures 5 / 1.01, placing the selection edge inside the border.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/nodeShapes/strokedBounds.ts, packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: analytic outset omits renderer pixel-width quantization
- confidence: sure

## A zero-width group border counts as visible content
- where: packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:35 (paintsGroupBox)
- scenario: Give an outline-clipped group no background and a solid border of width 0. The renderer draws neither fill nor stroke, but paintsGroupBox returns true. As a result, ownDrawnBoundsOf returns the group's pose box as its own visible contribution where an otherwise identical group with no border returns null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resolved stroke presence treated as visible ink
- confidence: sure

## SVG images request oversized rasters under unequal zoom
- where: packages/core/src/canvas/nodeShapes/imagePainter.ts:35 (drawnSize)
- scenario: Draw a 100 × 100 SVG into a 1000 × 100 pose under a view scaled 0.25 horizontally and 2 vertically at DPR 1. The quad occupies 250 × 200 device pixels, so the cache's power-of-two buckets need a 4× raster. The painter uses the larger zoom on both axes and requests for a 2000 × 200 quad, driving a 32× raster request before the cache cap. This spends raster work and bitmap budget on resolution the view cannot display.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scalar zoom used for both image axes
- confidence: sure

## A shared paint memo slot can return another painter's value
- where: packages/core/src/canvas/nodeShapes/memo.ts:14 (PAINT_SLOT)
- scenario: Use defaultDrawOne on the same boxed mark with both data.path and data.text, first with a registry that registers kit:text at high priority, then with the default registry. At layout scale 1 and with no inherited paint, the text painter leaves a HeldPaint object in the slot. The path painter gets that object where it expects DrawCommand[], and can return the object as the command list. Both registries can exist before the first draw, so registration invalidation cannot separate the calls.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pathPainter.ts, packages/core/src/canvas/nodeShapes/pathPosePainter.ts, packages/core/src/canvas/nodeShapes/shapePainter.ts, packages/text-tools/src/node/textPainter.ts
- size: design
- cause: same memo key shared by different painters and result types
- confidence: sure

## A large end marker makes the whole solid path pick as a wide stroke
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:38 (inkReach)
- scenario: Draw a 200-unit horizontal line with a 2-unit solid stroke and an end arrow of size 12. With shape picking at unit zoom and zero slop, a point 20 units above the line's midpoint picks the node even though the line is only 1 unit thick on each side and the arrow is far from the point. The reach passed to the precise test includes the arrow along the full length of the path. The broad query needs to allow for the arrow, while the precise test needs to restrict the arrow's hit area to its placement.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: design
- cause: marker extent reused as ribbon hit radius
- confidence: sure

## Square stroke caps have unpickable corners
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:34 (inkReach)
- scenario: Draw an open path from (0, 0) to (100, 0) with a 40-unit solid stroke and square caps. At unit zoom and zero pick slop, (118, 18) is inside the rendered cap and the 20-unit broad outset. The precise hit uses a capsule of radius 20, so the point about 25.5 units from the endpoint misses.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: capsule hit model ignores square cap geometry
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts
<!-- done: 8 findings, files read: 6 -->
