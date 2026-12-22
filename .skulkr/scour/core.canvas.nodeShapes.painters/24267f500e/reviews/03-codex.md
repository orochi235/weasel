## An invisible derived part can capture a click
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:165 (partsCover)
- scenario: Return two rectangles from pathFromParts, a filled one and a separate one with both paints omitted. Click within the normal positive pick tolerance of the unpainted rectangle's edge. partsCover calls inkCovers with no fill and zero reach, but inkCovers still accepts the outline using the tolerance. The node captures the click at a part that draws nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no paint check before testing each outline with pick tolerance
- confidence: sure

## A vertex-color override cannot remove authored colors
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:92 (withAnimatedVertexColors)
- scenario: Use a NodePaintCtx vertexColors callback that returns undefined for the fill of a path with authored anchor colors. The callback's return type allows an absent replacement, but the length guard keeps the authored colors in the command. The same applies to the stroke channel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement detection requires a valid array even when the replacement is absent
- confidence: sure

## Stretched SVG images rasterize at their unstretched size
- where: packages/core/src/canvas/nodeShapes/imagePainter.ts:32 (drawnSize)
- scenario: Display a 100×100 SVG in a 100×100 pose with transform [4, 0, 0, 1] at unit device-pixel scale. The image cache receives 100×100 as the required size and can settle on a 100×100 raster. The pose wrapper then draws it 400 pixels wide, magnifying that raster and blurring detail even after all loads settle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raster sizing omits the pose's linear transform
- confidence: sure

## A stretched path can miss clicks on its visible stroke
- where: packages/core/src/canvas/nodeShapes/pathPainter.ts:48 (PATH_PAINTER.ink)
- scenario: Draw a vertical line with world-unit width 10 and pose transform [4, 0, 0, 1]. The renderer stretches the stroke to 40 units wide. Picking measures against the framed silhouette with the original 5-unit half-width, so a click 15 units off the centerline misses even with a few units of tolerance. The derived painter has the same issue when it measures a world-unit stroke against the framed path.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/derivedPainter.ts, packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: design
- cause: stroke reach in the local frame is used as a distance in world space
- confidence: sure

## The tip of a miter join can be visible but unpickable
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:35 (inkReach)
- scenario: Draw an unfilled rectangle with a centered 20-unit stroke and miter joins. The visible exterior corner reaches 10 units past both adjacent edges. A click 9 units beyond both edges is inside the painted miter but is about 12.7 units from the nearest outline point. At unit scale with a 2-unit pick tolerance, the 10-unit half-width plus tolerance misses the painted corner.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: design
- cause: point picking models a miter join as a round distance envelope
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts

<!-- done: 5 findings, files read: 6 -->
