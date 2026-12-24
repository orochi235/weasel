## Painted strokes miss grabs on the inward side of their marker heads
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:51 (inkCovers)
- scenario: Give an unfilled 100×100 rectangle a painted width-2 stroke and a size-10 dot at each mid site. The dot at a corner covers a point 5 units inward from both edges. The point is inside the outline, so the picker uses the line's 1-unit inward reach and misses the dot. Only marker-only strokes call headsCover.
- evidence: read
- severity: medium
- size: function
- cause: marker picking is conditional on absent line paint
- confidence: sure

## Drawn bounds miss marker heads that move with a trim
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:228 (drawnStrokeBounds)
- scenario: Use a path pose for a polyline from (0,50) through (50,0) to (100,50), with a width-2 painted stroke and size-10 end dot. A trim ending at half the path puts the dot at the bend, where it extends above y=0. The measurement removes trim and measures the dot at (100,50), so the reported top stays near the bare bend and misses the dot.
- evidence: read
- severity: medium
- size: function
- cause: endpoint marker measured only at the untrimmed endpoint
- confidence: sure

## Marker-only hits resolve trim length after transforming the outline
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:76 (headsCover)
- scenario: Stretch a marker-only path horizontally by two and trim its horizontal run to an absolute length of 50. A small end dot renders at world x=100 from an origin of zero. The picker calls markerPlacements on the transformed outline with the original trim, so it tests for the dot at x=50 and misses the rendered dot.
- evidence: read
- severity: medium
- size: function
- cause: marker placements ignore the trim span resolved in the painter's frame
- confidence: sure

## Square cap corners are outside the stroke pick region
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Trim a horizontal path with a painted width-10 square-capped stroke to end at (50,0). With zero slop the visible point (54,4) misses because the distance to the trimmed centerline is greater than 5. The cap covers a square at the endpoint, while the hit region uses a radius.
- evidence: read
- severity: medium
- size: function
- cause: centerline distance ignores cap geometry
- confidence: sure

## Transparent dash gaps intercept picks
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: Pick halfway through a 40-unit gap of an unfilled width-2 dashed ellipse above another mark. The picker tests the whole outline and can select the ellipse through the gap instead of the mark underneath.
- evidence: read
- severity: medium
- size: function
- cause: stroke hit test ignores dash runs
- confidence: sure

## Screen-sized marker outlines are padded in the wrong frame
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:50 (strokedBounds)
- scenario: Put a screen-sized outlined bar marker at the end of a horizontal line and measure it under a screen map that scales x by 1/4 and y by 4. The marker path is already converted back to the local frame, but the half-outline width is added directly in that frame. The outline extends four times that padding along x, so the measured box cuts off its sides.
- evidence: read
- severity: medium
- size: function
- cause: marker outline padding bypasses the inverse screen metric
- confidence: sure

## Cached drawn bounds survive changes to registered marker geometry
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:251 (strokedPathBounds)
- scenario: Measure a path with an arrow, then use registerMarker to replace the arrow entry with a longer one while keeping the path and stroke objects. The renderer's marker command cache tracks registry changes, but the drawn box is reused from PATH_STROKED. The moved-path and pose-box caches also reuse measurements under unchanged stroke and view keys.
- evidence: read
- severity: medium
- size: function
- cause: drawn stroke cache keys omit marker registry generation
- confidence: sure

## A narrow section of a variable-width stroke picks as wide as its widest anchor
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)
- scenario: Draw an open polyline at x=0, 50 and 100 with vertex widths [30, 2, 2]. A zero-slop pick at (90,10) reports a hit because ink.outset is 15 everywhere. The painted segment there reaches just 1 unit from the line.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: maximum stroke reach is used as the final point test
- confidence: sure

## Marker-only picks cover blank space alongside a narrow marker
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:81 (headsCover)
- scenario: Register an independently painted version of the bar marker and use it as the only paint on a horizontal path. The bar is thin along the path and tall across it. An endpoint pick displaced along the path by the bar's half-height can hit the reach disc even though it is well beyond the bar's outline.
- evidence: read
- severity: low
- size: function
- cause: marker geometry is replaced with its maximum radial reach
- confidence: sure

## An animated square cap can extend past a sheared rectangle's drawn box
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:149 (poseOutlineDrawnBounds)
- scenario: Use a screen-width square-capped rectangle under the screen map (x,y) → (x+y,y), and animate a trim that starts just after the top-left corner. With half-width r, the top edge's start cap extends nearly 2r left in the local frame, since its backwards tangent and one normal both project left after inversion. The rectangle's uniform outset is only √2r on x and the rectangle skips the extra cap allowance.
- evidence: read
- severity: low
- size: function
- cause: rectangle cap shortcut assumes orthogonal screen edges
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 10 findings, files read: 6 -->
