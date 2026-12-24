## A blank unfilled shape can intercept a pick within tolerance
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)
- scenario: A built-in ellipse with both fill and stroke null reports a hit near its invisible boundary when the picker supplies positive tolerance. The untrimmed branch runs the distance test with zero ink reach. A blank shape should let the pick reach a visible mark behind it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tolerance applies without checking for ink
- confidence: sure

## Solid stroke picks miss square cap corners
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Trim a straight horizontal stroke of width 20 with square caps. With zero pick tolerance, a point eight units beyond and eight units above the trimmed end is visibly covered but outside the radius-10 distance test around the end. Adding a long dash switches to the stroke-region branch and picks the same cap point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: solid stroke represented by centerline distance
- confidence: sure

## Solid strokes make empty space next to a marker pickable along the entire shaft
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: On a long thin solid connector with a large end arrow, click well away from the arrow and several shaft widths to the side of the middle. inkReach includes the marker's reach in outset, which this branch applies to every point along the shaft. It can intercept picks intended for a nearby connector.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: marker extent applied as continuous stroke width
- confidence: sure

## Head-only picks count blank space around an arrow as painted
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:93 (headsCover)
- scenario: A connector has a triangular end arrow and null shaft paint. A zero-tolerance point in front of the tip can pass the radial reach test even though the triangle extends behind the tip. The same test also applies the largest head's reach at every site when the heads have different sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared radial reach replaces actual head geometry
- confidence: sure

## Rect drawn bounds miss miter tips under a sheared screen map
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:160 (poseOutlineDrawnBounds)
- scenario: A rectangle with a centered 20 px miter stroke under screen map [1, 0, 1, 1] uses an even outset of about 14.14 local units in x. The screen-space offset edges meet at a miter about 24.14 local units out in x. The reported bounds omit the painted tip, so snapping or fitting to those bounds misses the extremity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disk support used for a sheared miter join
- confidence: sure

## Outer-aligned dashed rect bounds measure dashes on the wrong perimeter
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:33 (strokedBounds)
- scenario: A 100-by-50 rect with a width-10 outer stroke, butt caps and dash [5, 1000] enters the measured bounds path when it also has a marker field, or via a direct strokedBounds call. The renderer shifts the rect out by 5 before dashing, so the first dash starts at x = -5. The bounds code starts the dash at x = 0 on the authored rect and doubles its crosswise width. The measured ribbon misses the actual dash's extension to the left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: centered double-width approximation bypasses the aligned rect ribbon
- confidence: sure

## Animated trim can move a marker outside the drawn bounds
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:248 (drawnStrokeBounds)
- scenario: Animate the end trim of a U-shaped connector whose untrimmed endpoint points back into the outline's box. When the trim reaches the bottom horizontal segment, a wide arrowhead sticks below that box. The bounds include the marker at the untrimmed and authored trim positions, while the animated paint puts it at the intermediate trim endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker extents sampled only at fixed trim positions
- confidence: sure

## A stretched solid outline is picked at its unstretched width
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)
- scenario: An unfilled built-in rect has transform [1, 0, 0, 3] and a 10-unit centered solid stroke. Away from the corners, a point 12 units outside its top edge is inside the rendered ribbon because its half-width stretches from 5 to 15. Picking tests the transformed silhouette with the original scalar reach of 5 and misses the point.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: world silhouette paired with local stroke width
- confidence: sure

## Solid tapered strokes are picked at their broadest width everywhere
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: A pressure-sensitive pencil path tapers from a width of 20 to a width of 2. Near the thin end, a point six units from the shaft can hit because inkReach reports the maximum width along the whole path. The picker should use the local width of the ribbon plus the requested tolerance.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: maximum vertex width used for every segment
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 9 findings, files read: 6 -->
