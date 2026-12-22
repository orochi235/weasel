## A large arrowhead makes the middle of a thin line grab from far away
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:34 (inkReach)
- scenario: Give a long unfilled line a 2-unit stroke and a large end arrow. The outline pick accepts points beside the middle of the line at the arrow's reach, even though the line is only 1 unit wide on that side and the arrow is at the far end. The head's grab region should be confined to its placement.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: marker reach folded into the line's uniform pick radius
- confidence: sure

## Picking a stretched derived part uses its unstretched stroke width
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:167 (partsCover)
- scenario: Draw a horizontal part with a 10-unit world stroke and apply a pose transform that stretches Y by 3. The rendered ribbon extends 15 units from its centerline, but a point 10 units away is rejected with zero pick tolerance because only the centerline was transformed and the reach is still 5.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: design
- cause: world stroke reach tested in the transformed frame without the pose metric
- confidence: sure

## Multipart paths drop animated stroke colors on inherited strokes
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:110 (DERIVED_PAINTER.paint)
- scenario: Return a single part with a two-anchor path and stroke INHERIT through pathFromParts, then set the node's animated stroke colors to two RGBA values. The inherited stroke retains its base colors because the multipart branch never consults the color resolver. Returning the same path directly applies the animation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multipart branch applies trim but skips the vertex color override
- confidence: sure

## SVG image raster sizing misses enlargement by the pose transform
- where: packages/core/src/canvas/nodeShapes/imagePainter.ts:62 (IMAGE_PAINTER.paint)
- scenario: Draw an SVG image at a 100×100 pose with a 4× pose transform and a 1× view and device density. The painter asks the cache for roughly 100×100 before raster quantization, and the render wrapper stretches that bitmap to 400×400. The requested raster size should account for the pose transform so the SVG stays sharp on screen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raster demand measured from the untransformed pose box
- confidence: sure

## A derived path with a zero-width stroke contributes a drawn box
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:55 (derivedDrawnBounds)
- scenario: Give a derived connector no fill and set its painted stroke width to 0. Stroke resolution preserves the record but no ribbon or heads draw. The drawn-bounds function still returns the full connector outline, so a geometry consumer combining drawn boxes includes the invisible connector.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stroke presence treated as ink even when width disables it
- confidence: sure

## Files read
packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts
<!-- done: 5 findings, files read: 6 -->
