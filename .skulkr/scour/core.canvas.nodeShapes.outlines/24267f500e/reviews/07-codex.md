## Solid stroke picking misses painted square-cap corners
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: An unfilled 10-unit stroke with square caps is trimmed to end at (50, 0) on a horizontal line. At zero pick tolerance, (54, 4) lies inside the painted cap but fails the capsule distance test because it is more than 5 units from the segment. Adding a dash pattern that leaves the same segment visible switches picking to the actual cap geometry.
- evidence: read
- severity: medium
- size: function
- cause: capsule distance substitutes for stroke geometry
- confidence: sure

## Marker-only picking accepts points inside a head's reach even when the head never paints there
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:86 (headsCover)
- scenario: Give an unfilled horizontal line a marker-only stroke with a dot end marker of numeric size. A point one half of the reported maximum reach to the right of the dot can be outside its painted circle, because the maximum is measured to the dot's bounding-box corner. At zero tolerance the head still grabs the point. Directional arrowheads similarly grab empty space around their tips.
- evidence: read
- severity: medium
- size: function
- cause: global maximum marker reach used as a filled disk at every site
- confidence: sure

## Solid stroke picking loses the pose frame's stretch
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: Give an unfilled rectangle a solid world-width 10 stroke and a pose transform that doubles y. With zero tolerance a point 8 world units above the middle of its top edge is painted, since the renderer stretches the local 5-unit half-width to 10. Picking compares world distance with the original 5 and misses.
- evidence: read
- severity: medium
- size: design
- cause: world silhouette tested against stroke widths in the node's frame
- confidence: sure

## Picking a transformed dashed outer rect uses the wrong dash route
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:70 (dashedInkCovers)
- scenario: Rotate an unfilled 100 by 60 rect with a world-width 10 outer stroke, butt caps, and dash [5, 1000]. The renderer starts the first dash at the top-left corner of the rect shifted outward by 5. Picking converts that rect to a polygon, so strokeRegion takes the polygon alignment path and starts the dash at the original top-left corner. The same painted dash can be picked before rotation and missed after rotation.
- evidence: read
- severity: medium
- size: function
- cause: converting the local rect to a polygon discards the aligned-rect fast path
- confidence: sure

## Solid stroke picking applies the widest vertex width to the whole outline
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: Give an unfilled rect a centered stroke with vertex widths [2, 2, 40, 2]. At zero tolerance a point 10 units outside the middle of the top edge grabs the rect, although the stroke there extends only 1 unit. Widening the opposite corner should leave the top edge's hit region the same.
- evidence: read
- severity: medium
- size: function
- cause: one maximum width substitutes for interpolated stroke widths
- confidence: sure

## Drawn bounds miss a marker moved by an animated trim
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:252 (drawnStrokeBounds)
- scenario: On a path-posed node, use M 0 50 L 50 0 L 100 50 with a width-2 stroke and a size-10 dot end marker. Animate the end trim to 0.5 without setting an authored trim. The renderer puts the dot at (50, 0), where it protrudes above the apex by about 12 units. The drawn bounds measure the dot only at (100, 50) and omit that protrusion.
- evidence: read
- severity: medium
- size: function
- cause: marker bounds cover only the full path and authored trim
- confidence: sure

## Measured bounds can clip the first dash of an outer-aligned rectangle
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:36 (strokedBounds)
- scenario: Stroke a 100 by 60 rect at (0, 0) with outer alignment, width 10, butt caps, dash [5, 1000], and a size-1 dot mid marker. The marker selects measured bounds. The renderer starts the first dash at x = -5 on its shifted rect. The measurement starts the doubled centered dash at x = 0, and the small mid marker on the left extends only to about x = -1.2. The returned bounds omit part of the dash.
- evidence: read
- severity: medium
- size: function
- cause: measured ribbon ignores the renderer's aligned-rect fast path
- confidence: sure

## Rect drawn bounds ignore a broad nib's narrow axis
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:196 (reachesUnevenly)
- scenario: Give a rect a centered width-20 stroke with a horizontal nib at ratio 0.1 and bevel joins. The top and bottom edges run along the nib and extend roughly 1 unit beyond the rect. Drawn bounds add 10 units there, so alignment and spacing based on the drawn box use empty space.
- evidence: read
- severity: low
- size: line
- cause: nib strokes use the uniform outset shortcut
- confidence: sure

## Files read
packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts
<!-- done: 8 findings, files read: 6 -->
