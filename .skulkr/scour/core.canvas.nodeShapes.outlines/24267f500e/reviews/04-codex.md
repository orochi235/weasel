## Rectangular Path poses drop declared vertex colors
- where: packages/core/src/canvas/nodeShapes/pathPosePainter.ts:25 (PATH_POSE_PAINTER.matches)
- scenario: Give a node a filled Path pose and four distinct RGBA anchor colors. With a rectangular polygon pose, this painter forwards the colors through pathCommand. With an equivalent `{kind: 'rect', x, y, width, height}` Path pose, the rect exclusion sends the node to the rect fallback, whose shared shape painter never forwards the declared colors. The rectangle loses its vertex shading.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts, packages/core/src/canvas/nodeShapes/shapePainter.ts
- size: function
- cause: rectangular Path poses use a painter with different paint field support
- confidence: sure

## Picking a painted stroke misses marker ink on the inside of a closed outline
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:51 (inkCovers)
- scenario: Give a stroke-only rectangle a width-2 painted stroke and a large mid dot. Click on the part of a corner dot lying inside the rectangle, several units from either adjacent edge. The point is visibly painted, but picking uses the 1-unit ribbon inset, which omits the marker entirely.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: marker hits are handled separately only when ribbon paint is absent
- confidence: sure

## Marker-only picking fills the empty space around the marker
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:80 (headsCover)
- scenario: Use an open V marker with its own outline paint and no ribbon paint. At zero tolerance, click between the two arms toward the open end. The click is inside the marker's maximum reach and is accepted even though neither arm covers it. Each marker site also receives the maximum reach of every marker on the stroke, so a small head can inherit a large head's grab radius.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: a shared enclosing radius stands in for each placed marker's ink
- confidence: sure

## Stroke picking accepts the empty spans between dashes
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: Give an unfilled rectangle a width-4 butt stroke with dash [10, 30]. Pick on the center of a 30-unit gap away from the corners, with zero tolerance. The whole edge goes through the continuous stroke distance test and accepts the pick. Supplying a trim still treats the entire trimmed span as continuous.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: dash runs are omitted from outline hit testing
- confidence: sure

## Stroke picking treats square and butt ends as round capsules
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:68 (outlineWithin)
- scenario: Open the stroke of an unfilled rectangle with a trim ending midway along its horizontal edge. At width 10, an offset of 4 along the tangent and 4 across from the trimmed endpoint is on a square cap and misses the radius-5 capsule. With a butt cap, a point 3 units beyond the endpoint on the tangent hits the capsule despite being outside the paint.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cap style is discarded by the distance test
- confidence: sure

## Drawn bounds omit markers moved by a trim
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:229 (drawnStrokeBounds)
- scenario: Draw an open L from (0,0) to (100,0) to (100,100) with a large end dot. Trim the end to halfway along the top segment. The renderer places the dot there, above y=0, while the bounds only measure the untrimmed end dot at (100,100). Neither the whole shaft nor a shaft cap allowance covers the relocated dot's reach.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: removing trim moves marker sites before measuring their reach
- confidence: sure

## Registering or replacing a marker leaves drawn bounds cached for the old marker
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:252 (strokedPathBounds)
- scenario: Measure a path with a named marker, register a larger override for that name, and measure again with the same path, stroke and view. The renderer can draw the new marker but the cached box keeps the old reach. Disposing the override has the same issue in reverse. The posed-path reuse and pose-box cache also omit markerGeneration.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: marker registry generation is missing from the bounds cache keys
- confidence: sure

## Screen-sized marker outlines are padded in the wrong coordinate space
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:50 (strokedBounds)
- scenario: Put a screen-sized outlined dot at the end of a horizontal line and measure under the screen map [2, 0, 0, 0.5]. The marker path is mapped back into world coordinates, but the outline radius is still measured in the marker's screen metric. Along y the renderer's outline extends twice the scalar radius added by the box.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: marker space is discarded before computing outline padding
- confidence: sure

## Square caps on screen-width rect strokes can escape the rect's drawn box
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:149 (poseOutlineDrawnBounds)
- scenario: Use a width-{px: 20} square-cap stroke on a 100 by 100 rect under screen map [1, 0, 1, 1]. Trim the clockwise top edge at x=99. The cap can extend 20 local units right of its endpoint because inverse shear adds the tangent and normal offsets, while the uniform outset is only 10√2. The measured base ribbon is untrimmed, and the function skips the square-cap allowance for rectangles.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: a rect's local side directions do not stay perpendicular in the screen metric
- confidence: sure

## Stroke bounds flatten curves more coarsely than the renderer
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:77 (flattenAt)
- scenario: Measure a thick, curved path at a zoom between powers of two, or under an anisotropic screen map. Bounds divide the default pixel tolerance by the scalar zoom, while the mesh uses the greatest stretch and rounds the tolerance down to a power of two. A cubic with an extremum between coarse samples can have a finer ribbon vertex farther out. The ordinary tolerance branch adds no padding for that difference.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/flattenTolerance.ts
- size: function
- cause: the bounds and renderer use different curve flattening policies
- confidence: likely

## A wide vertex makes thin segments of the same stroke pickable from far away
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)
- scenario: Draw an unfilled square path with vertex widths [40, 2, 2, 2]. Pick 10 units outward from the midpoint of an edge joining two width-2 vertices, with zero tolerance. The renderer gives that edge a 1-unit half-width, but the pick uses the 20-unit maximum half-width from another vertex.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: maximum stroke width is used at every position on the outline
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 11 findings, files read: 6 -->
